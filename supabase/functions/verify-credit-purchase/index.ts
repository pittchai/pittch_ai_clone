import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[VERIFY-CREDIT-PURCHASE] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const { session_id } = await req.json();
    
    if (!session_id) {
      throw new Error("Missing session_id parameter");
    }
    
    logStep("Verifying session", { session_id });

    // Initialize Stripe
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Retrieve the checkout session from Stripe
    const session = await stripe.checkout.sessions.retrieve(session_id);
    logStep("Session retrieved", { 
      status: session.status, 
      paymentStatus: session.payment_status,
      metadata: session.metadata 
    });

    // Verify this is a credit purchase
    if (session.metadata?.type !== "credit_purchase") {
      logStep("Not a credit purchase session", { type: session.metadata?.type });
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Not a credit purchase session" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    // Verify payment was successful
    if (session.payment_status !== "paid") {
      logStep("Payment not completed", { paymentStatus: session.payment_status });
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Payment not completed" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const userId = session.metadata?.user_id;
    const creditsAmount = parseInt(session.metadata?.credits_amount || "0", 10);

    if (!userId || !creditsAmount) {
      throw new Error("Missing user_id or credits_amount in session metadata");
    }

    logStep("Processing credit purchase", { userId, creditsAmount });

    // Check if we've already processed this session (idempotency)
    const { data: existingEvent } = await supabaseAdmin
      .from("billing_events")
      .select("id")
      .eq("stripe_event_id", `credit_purchase_${session_id}`)
      .maybeSingle();

    if (existingEvent) {
      logStep("Credits already applied for this session", { eventId: existingEvent.id });
      return new Response(JSON.stringify({ 
        success: true, 
        already_applied: true,
        credits_amount: creditsAmount 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Get current subscription
    const { data: subscription, error: subError } = await supabaseAdmin
      .from("subscriptions")
      .select("ai_credits_limit")
      .eq("user_id", userId)
      .single();

    if (subError) {
      logStep("Error fetching subscription", { error: subError.message });
      throw new Error(`Failed to fetch subscription: ${subError.message}`);
    }

    const currentLimit = subscription?.ai_credits_limit || 0;
    const newLimit = currentLimit + creditsAmount;

    logStep("Updating credits", { currentLimit, creditsAmount, newLimit });

    // Update the subscription with new credits
    const { error: updateError } = await supabaseAdmin
      .from("subscriptions")
      .update({ ai_credits_limit: newLimit })
      .eq("user_id", userId);

    if (updateError) {
      logStep("Error updating subscription", { error: updateError.message });
      throw new Error(`Failed to update credits: ${updateError.message}`);
    }

    // Record in billing_events for idempotency
    const { error: eventError } = await supabaseAdmin
      .from("billing_events")
      .insert({
        stripe_event_id: `credit_purchase_${session_id}`,
        event_type: "credit_purchase_verified",
        customer_id: session.customer as string || null,
        payload: {
          session_id,
          user_id: userId,
          credits_amount: creditsAmount,
          verified_at: new Date().toISOString(),
        },
      });

    if (eventError) {
      logStep("Warning: Failed to record billing event", { error: eventError.message });
      // Don't throw - credits were applied successfully
    }

    logStep("Credits successfully applied", { userId, creditsAmount, newLimit });

    return new Response(JSON.stringify({ 
      success: true, 
      credits_amount: creditsAmount,
      new_limit: newLimit 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
