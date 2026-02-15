import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Product IDs mapping - actual Stripe product IDs
const PRODUCT_TO_PLAN: Record<string, string> = {
  // NEW pricing products (Jan 2026 - updated)
  "prod_TmSa3UmZAQUqsd": "growth",  // Growth plan ($35/month)
  "prod_TmSa2HYCaoLnI8": "growth",  // Growth plan annual ($294/year)
  "prod_TmSbJBsPMZZh9V": "pro",     // Pro plan ($95/month)
  "prod_TmSd3DHty80TUP": "pro",     // Pro plan annual ($798/year)
  // Previous pricing products (keep for existing subscribers)
  "prod_TkXRGcLp9z798K": "growth",  // Growth plan ($39/month)
  "prod_TkXVcrTEjoQhQT": "growth",  // Growth plan annual
  "prod_TkXVjuFglGWEYl": "pro",     // Pro plan ($99/month)
  "prod_TkXWfbcvhP8Llo": "pro",     // Pro plan annual
  // Legacy products (keep for existing subscribers)
  "prod_TcPIGzm67Qxk1J": "growth",  // Growth plan (old $19)
  "prod_TilmtFxa20VFuv": "growth",  // Growth plan (Payment Link)
  "prod_TcPiDImYWx8JHr": "pro",     // Pro plan (old $39)
};

// Plan limits (Jan 2026 update - increased limits)
const PLAN_LIMITS: Record<string, { contacts: number; emails: number; emailsDaily: number; aiCredits: number; unlocks: number; unlocksDaily: number }> = {
  growth: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
  pro: { contacts: 3000, emails: 3000, emailsDaily: 100, aiCredits: 1500, unlocks: 3000, unlocksDaily: 100 },
};

const TRIAL_LIMITS = {
  contacts: 10,
  emails: 10,
  emailsDaily: 10,
  aiCredits: 5,
  unlocks: 10,
  unlocksDaily: 10,
};

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ADMIN-SYNC-SUBSCRIPTION] ${step}${detailsStr}`);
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
    logStep("Function started");

    // Verify admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: adminData, error: adminError } = await supabaseClient.auth.getUser(token);
    if (adminError) throw new Error(`Auth error: ${adminError.message}`);
    
    const adminId = adminData.user?.id;
    if (!adminId) throw new Error("No admin user");

    // Check if user has super_admin or admin role (both can sync subscriptions)
    const { data: isSuperAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: adminId,
      _role: "super_admin",
    });

    const { data: isAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: adminId,
      _role: "admin",
    });

    if (!isSuperAdmin && !isAdmin) {
      throw new Error("Unauthorized: Admin access required");
    }

    logStep("Admin verified", { adminId });

    // Get target user ID
    const { userId } = await req.json();
    if (!userId) throw new Error("userId is required");

    logStep("Syncing subscription for user", { userId });

    // Get the user's email from profiles
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .single();

    if (!profile?.email) {
      throw new Error("User profile not found");
    }

    const userEmail = profile.email;
    logStep("Found user email", { userEmail });

    // Get current subscription state
    const { data: currentSub } = await supabaseClient
      .from('subscriptions')
      .select('is_trial, unlocks_limit, emails_limit, ai_credits_limit, plan')
      .eq('user_id', userId)
      .single();

    logStep("Current subscription state", currentSub);

    // Initialize Stripe
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });

    // Find Stripe customer
    const customers = await stripe.customers.list({ email: userEmail, limit: 1 });
    
    if (customers.data.length === 0) {
      logStep("No Stripe customer found");
      return new Response(JSON.stringify({
        success: true,
        message: "No Stripe customer found for this email",
        hasStripeCustomer: false,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId });

    // Get subscriptions from Stripe
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    });

    logStep("Stripe subscriptions", { 
      count: subscriptions.data.length,
      statuses: subscriptions.data.map((s: { id: string; status: string }) => ({ id: s.id, status: s.status }))
    });

    // Find active subscription
    const activeSubscription = subscriptions.data.find(
      (s: { status: string }) => s.status === 'active' || s.status === 'trialing'
    );

    if (!activeSubscription) {
      logStep("No active Stripe subscription found");
      return new Response(JSON.stringify({
        success: true,
        message: "No active subscription in Stripe",
        hasActiveSubscription: false,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const isTrial = activeSubscription.status === 'trialing';
    const subscriptionEnd = new Date(activeSubscription.current_period_end * 1000).toISOString();
    const trialEndsAt = activeSubscription.trial_end 
      ? new Date(activeSubscription.trial_end * 1000).toISOString() 
      : null;
    
    const productId = activeSubscription.items.data[0]?.price?.product as string;
    const plan = PRODUCT_TO_PLAN[productId] || "growth";
    
    logStep("Active subscription found", { 
      subscriptionId: activeSubscription.id,
      status: activeSubscription.status,
      productId,
      plan,
      isTrial
    });

    // Determine limits
    const limits = isTrial ? TRIAL_LIMITS : (PLAN_LIMITS[plan] || TRIAL_LIMITS);

    // Check if we need to fix a trial→active mismatch
    const wasMismatch = currentSub?.is_trial === true && !isTrial;
    
    // Build update data
    const updateData: Record<string, unknown> = {
      plan: plan,
      stripe_customer_id: customerId,
      stripe_subscription_id: activeSubscription.id,
      status: activeSubscription.status,
      access_status: 'active',
      billing_period_end: subscriptionEnd,
      is_trial: isTrial,
      trial_ends_at: trialEndsAt,
      contacts_limit: limits.contacts,
      emails_limit: limits.emails,
      emails_daily_limit: limits.emailsDaily,
      ai_credits_limit: limits.aiCredits,
      unlocks_limit: limits.unlocks,
      unlocks_daily_limit: limits.unlocksDaily,
    };

    // Reset usage if transitioning from trial to active
    if (wasMismatch) {
      logStep("Detected trial→active mismatch - resetting usage counters");
      updateData.contacts_used = 0;
      updateData.emails_used = 0;
      updateData.ai_credits_used = 0;
      updateData.unlocks_used = 0;
    }

    // Update subscription
    const { error: updateError } = await supabaseClient
      .from('subscriptions')
      .update(updateData)
      .eq('user_id', userId);

    if (updateError) {
      throw new Error(`Failed to update subscription: ${updateError.message}`);
    }

    logStep("Subscription updated successfully", { 
      plan, 
      isTrial, 
      limits,
      wasMismatch
    });

    return new Response(JSON.stringify({
      success: true,
      subscribed: true,
      plan,
      subscription_end: subscriptionEnd,
      is_trial: isTrial,
      trial_ends_at: trialEndsAt,
      wasMismatch,
      previousLimits: currentSub ? {
        unlocks: currentSub.unlocks_limit,
        emails: currentSub.emails_limit,
        ai_credits: currentSub.ai_credits_limit,
      } : null,
      newLimits: limits,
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
