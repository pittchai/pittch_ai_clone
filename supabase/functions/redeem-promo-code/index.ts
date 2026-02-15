import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const user = userData.user;
    if (!user) throw new Error("User not authenticated");

    // Get promo code from request
    const { code } = await req.json();
    if (!code) throw new Error("Promo code is required");

    console.log(`[REDEEM-PROMO] User ${user.id} attempting to redeem code: ${code}`);

    // Find the promo code (case-insensitive)
    const { data: promoCode, error: promoError } = await supabaseClient
      .from("promo_codes")
      .select("*")
      .ilike("code", code)
      .eq("is_active", true)
      .single();

    if (promoError || !promoCode) {
      console.log(`[REDEEM-PROMO] Invalid code: ${code}`);
      throw new Error("Invalid or expired promo code");
    }

    // Check if expired
    if (promoCode.expires_at && new Date(promoCode.expires_at) < new Date()) {
      throw new Error("This promo code has expired");
    }

    // Check if max uses reached
    if (promoCode.max_uses && promoCode.current_uses >= promoCode.max_uses) {
      throw new Error("This promo code has reached its maximum uses");
    }

    // Check if user already redeemed this code
    const { data: existingRedemption } = await supabaseClient
      .from("promo_code_redemptions")
      .select("id")
      .eq("promo_code_id", promoCode.id)
      .eq("user_id", user.id)
      .single();

    if (existingRedemption) {
      throw new Error("You have already redeemed this promo code");
    }

    // Get plan limits (Jan 2026 update)
    const planLimits = {
      pro: { contacts: 2000, emails: 2000, ai_credits: 1000 },
      growth: { contacts: 500, emails: 500, ai_credits: 250 },
      free: { contacts: 10, emails: 10, ai_credits: 0 }
    };

    const limits = planLimits[promoCode.plan as keyof typeof planLimits] || planLimits.free;

    // Update user's subscription
    const { error: updateError } = await supabaseClient
      .from("subscriptions")
      .update({
        plan: promoCode.plan,
        access_status: "active",
        status: "active",
        is_trial: false,
        contacts_limit: limits.contacts,
        emails_limit: limits.emails,
        ai_credits_limit: limits.ai_credits,
        contacts_used: 0,
        emails_used: 0,
        ai_credits_used: 0,
        updated_at: new Date().toISOString()
      })
      .eq("user_id", user.id);

    if (updateError) {
      console.error(`[REDEEM-PROMO] Failed to update subscription:`, updateError);
      throw new Error("Failed to upgrade subscription");
    }

    // Record the redemption
    const { error: redemptionError } = await supabaseClient
      .from("promo_code_redemptions")
      .insert({
        promo_code_id: promoCode.id,
        user_id: user.id
      });

    if (redemptionError) {
      console.error(`[REDEEM-PROMO] Failed to record redemption:`, redemptionError);
    }

    // Increment usage count
    await supabaseClient
      .from("promo_codes")
      .update({ current_uses: promoCode.current_uses + 1 })
      .eq("id", promoCode.id);

    console.log(`[REDEEM-PROMO] Successfully upgraded user ${user.id} to ${promoCode.plan} plan`);

    return new Response(JSON.stringify({ 
      success: true, 
      plan: promoCode.plan,
      message: `Successfully upgraded to ${promoCode.plan.charAt(0).toUpperCase() + promoCode.plan.slice(1)} plan!`
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[REDEEM-PROMO] Error:`, errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
