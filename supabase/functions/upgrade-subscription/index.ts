import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[UPGRADE-SUBSCRIPTION] ${step}${detailsStr}`);
};

// Price IDs for all plans
const PRICE_IDS = {
  growth: {
    monthly: "price_1SotfHAb0rSC621akOVCMBBU",
    annual: "price_1SotfZAb0rSC621a3iBdEPwq",
  },
  pro: {
    monthly: "price_1SotgMAb0rSC621aMqAGhL26",
    annual: "price_1SoticAb0rSC621aia5tgK19",
  },
};

// Plan limits configuration
const PLAN_LIMITS = {
  growth: {
    emails_limit: 1000,
    ai_credits_limit: 500,
    contacts_limit: 1000,
    unlocks_limit: 1000,
  },
  pro: {
    emails_limit: 2000,
    ai_credits_limit: 1000,
    contacts_limit: 2000,
    unlocks_limit: 2000,
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const { targetPlan, interval } = await req.json();
    logStep("Request parameters", { targetPlan, interval });

    // Validate target plan
    if (targetPlan !== "pro" && targetPlan !== "growth") {
      throw new Error("Invalid target plan. Must be 'growth' or 'pro'");
    }

    const priceIds = PRICE_IDS[targetPlan as keyof typeof PRICE_IDS];
    const newPriceId = interval === "annual" ? priceIds.annual : priceIds.monthly;
    logStep("Target price ID", { newPriceId, targetPlan });

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });

    // Find the customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    if (customers.data.length === 0) {
      throw new Error("No Stripe customer found. Please subscribe to a plan first.");
    }
    const customerId = customers.data[0].id;
    logStep("Found customer", { customerId });

    // Find active or trialing subscription (to support Starter trial users)
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    });

    // Find the first active or trialing subscription
    const subscription = subscriptions.data.find(
      (sub: Stripe.Subscription) => sub.status === "active" || sub.status === "trialing"
    );

    if (!subscription) {
      throw new Error("No active subscription found. Please subscribe to a plan first.");
    }

    const subscriptionItemId = subscription.items.data[0].id;
    const currentPriceId = subscription.items.data[0].price.id;
    logStep("Found subscription", { 
      subscriptionId: subscription.id, 
      itemId: subscriptionItemId,
      status: subscription.status,
      currentPriceId 
    });

    // Check if already on the target plan
    if (currentPriceId === newPriceId) {
      return new Response(JSON.stringify({ 
        error: "You are already on this plan",
        alreadyOnPlan: true
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    // Update the subscription with proration
    let updatedSubscription;
    try {
      updatedSubscription = await stripe.subscriptions.update(subscription.id, {
        items: [{
          id: subscriptionItemId,
          price: newPriceId,
        }],
        proration_behavior: "always_invoice",
        payment_behavior: "error_if_incomplete",
        // Cancel any trial immediately when upgrading
        trial_end: "now",
        metadata: {
          plan: targetPlan,
          upgraded_at: new Date().toISOString(),
          upgraded_from: subscription.status === "trialing" ? "starter_trial" : "growth",
        },
      });
    } catch (stripeError: any) {
      logStep("Stripe update error", { 
        type: stripeError.type,
        code: stripeError.code,
        message: stripeError.message 
      });

      // Handle specific Stripe errors with user-friendly messages
      if (stripeError.type === 'StripeCardError') {
        const code = stripeError.code;
        let userMessage = "Your card was declined. Please update your payment method.";
        
        if (code === 'card_declined') {
          userMessage = "Your card was declined. Please try a different card or contact your bank.";
        } else if (code === 'insufficient_funds') {
          userMessage = "Insufficient funds. Please use a different payment method.";
        } else if (code === 'expired_card') {
          userMessage = "Your card has expired. Please update your payment method in the billing portal.";
        } else if (code === 'incorrect_cvc') {
          userMessage = "Card verification failed. Please update your payment method.";
        } else if (code === 'processing_error') {
          userMessage = "Payment processing error. Please try again in a few minutes.";
        }

        return new Response(JSON.stringify({ 
          error: userMessage,
          code: code,
          requiresPaymentUpdate: true 
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 402,
        });
      }

      if (stripeError.type === 'StripeInvalidRequestError') {
        return new Response(JSON.stringify({ 
          error: "Unable to process upgrade. Please contact support.",
          code: stripeError.code
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }

      throw stripeError;
    }

    logStep("Subscription updated", { 
      newSubscriptionId: updatedSubscription.id,
      status: updatedSubscription.status 
    });

    // Get the correct limits for the target plan
    const limits = PLAN_LIMITS[targetPlan as keyof typeof PLAN_LIMITS];

    // Update local database
    const { error: updateError } = await supabaseClient
      .from("subscriptions")
      .update({
        plan: targetPlan,
        stripe_price_id: newPriceId,
        updated_at: new Date().toISOString(),
        is_trial: false,
        trial_ends_at: null,
        ...limits,
      })
      .eq("user_id", user.id);

    if (updateError) {
      logStep("Warning: Failed to update local subscription", { error: updateError.message });
      // Don't throw - Stripe update succeeded, webhook will sync later
    } else {
      logStep("Local subscription updated with limits", limits);
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: `Subscription upgraded to ${targetPlan === 'pro' ? 'Pro' : 'Growth'} with prorated billing`,
      plan: targetPlan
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
