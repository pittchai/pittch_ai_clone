import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

// Price IDs for each plan and interval (NEW pricing Jan 2026 - updated)
const PRICE_IDS: Record<string, Record<string, string>> = {
  growth: {
    monthly: "price_1SotfHAb0rSC621akOVCMBBU",  // $35/month
    annual: "price_1SotfZAb0rSC621a3iBdEPwq",   // $294/year
  },
  pro: {
    monthly: "price_1SotgMAb0rSC621aMqAGhL26",  // $95/month
    annual: "price_1SoticAb0rSC621aia5tgK19",   // $798/year
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    logStep("Function started");

    // Parse request body for plan and interval
    const body = await req.json().catch(() => ({}));
    const plan = body.plan || "growth";
    const interval = body.interval || "monthly";
    logStep("Request params", { plan, interval });

    // Validate plan and interval
    if (!PRICE_IDS[plan] || !PRICE_IDS[plan][interval]) {
      throw new Error(`Invalid plan (${plan}) or interval (${interval})`);
    }

    const priceId = PRICE_IDS[plan][interval];
    logStep("Selected price", { priceId, plan, interval });

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Check if customer exists or create one
    let customerId: string | undefined;
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing customer", { customerId });
      
      // CRITICAL: Check for existing active subscriptions to prevent duplicates
      const existingSubscriptions = await stripe.subscriptions.list({
        customer: customerId,
        status: 'active',
        limit: 10,
      });
      
      // Also check for trialing subscriptions
      const trialingSubscriptions = await stripe.subscriptions.list({
        customer: customerId,
        status: 'trialing',
        limit: 10,
      });
      
      const allActiveSubscriptions = [
        ...existingSubscriptions.data,
        ...trialingSubscriptions.data,
      ];
      
      if (allActiveSubscriptions.length > 0) {
        logStep("BLOCKED: Customer already has active subscription(s)", {
          customerId,
          subscriptionCount: allActiveSubscriptions.length,
          subscriptionIds: allActiveSubscriptions.map(s => s.id),
        });
        
        // Log this as an anomaly - user reached checkout despite having active subscription
        try {
          await supabaseClient
            .from('subscription_sync_anomalies')
            .insert({
              user_id: user.id,
              user_email: user.email,
              anomaly_type: 'duplicate_checkout_attempt',
              source_component: 'create-checkout',
              db_access_status: null, // We don't have this info here
              stripe_subscribed: true,
              stripe_plan: plan,
              details: {
                customer_id: customerId,
                existing_subscription_count: allActiveSubscriptions.length,
                existing_subscription_ids: allActiveSubscriptions.map(s => s.id),
                attempted_plan: plan,
                attempted_interval: interval,
                message: 'User attempted checkout while having active Stripe subscription(s)'
              }
            });
          logStep("Anomaly logged for duplicate checkout attempt");
        } catch (anomalyError) {
          logStep("Failed to log anomaly", { error: String(anomalyError) });
        }
        
        return new Response(
          JSON.stringify({ 
            error: "already_subscribed",
            message: "You already have an active subscription. Please manage it from your account settings.",
          }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
          }
        );
      }
      
      logStep("No active subscriptions found, proceeding with checkout");
    } else {
      // Create new customer with metadata
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: {
          supabase_user_id: user.id,
        },
      });
      customerId = customer.id;
      logStep("Created new customer", { customerId });

      // Save customer ID to subscriptions table
      await supabaseClient
        .from("subscriptions")
        .update({ stripe_customer_id: customerId })
        .eq("user_id", user.id);
    }

    const origin = req.headers.get("origin") || "http://localhost:3000";
    
    // Check if customer has prior transactions (charges or payments)
    const charges = await stripe.charges.list({ customer: customerId, limit: 1 });
    const hasPriorTransactions = charges.data.length > 0;
    logStep("Customer transaction history", { hasPriorTransactions, customerId });

    logStep("Creating checkout session", { origin, customerId });

    // Build checkout session options
    const sessionOptions: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      client_reference_id: user.id,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      subscription_data: {
        metadata: {
          supabase_user_id: user.id,
          plan: plan,
          entry: "checkout_session",
        },
      },
      payment_method_types: ["card", "link"],
      success_url: `${origin}/checkout-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/subscribe?canceled=true`,
      metadata: {
        supabase_user_id: user.id,
        plan: plan,
        interval: interval,
        entry: "checkout_session",
      },
    };

    // Apply BRANDDEALS promo code only for new customers on monthly plans
    // Returning customers or annual plans can manually enter promo codes
    if (hasPriorTransactions || interval === "annual") {
      sessionOptions.allow_promotion_codes = true;
      logStep("Allowing manual promo codes", { hasPriorTransactions, interval });
    } else {
      // BRANDDEALS - 20% off first month for new customers on monthly plans
      // Look up the promotion code ID and auto-apply it
      try {
        const promoCodes = await stripe.promotionCodes.list({
          code: "BRANDDEALS",
          active: true,
          limit: 1,
        });
        
        if (promoCodes.data.length > 0) {
          const promoCodeId = promoCodes.data[0].id;
          sessionOptions.discounts = [{ promotion_code: promoCodeId }];
          logStep("Auto-applying BRANDDEALS promo code", { promoCodeId });
        } else {
          // Fallback to manual entry if promo code not found
          sessionOptions.allow_promotion_codes = true;
          logStep("BRANDDEALS promo code not found, allowing manual entry");
        }
      } catch (promoError) {
        // Fallback to manual entry if lookup fails
        sessionOptions.allow_promotion_codes = true;
        logStep("Failed to lookup BRANDDEALS promo, allowing manual entry", { 
          error: promoError instanceof Error ? promoError.message : String(promoError) 
        });
      }
    }

    const session = await stripe.checkout.sessions.create(sessionOptions);

    logStep("Checkout session created", { sessionId: session.id, url: session.url });

    return new Response(JSON.stringify({ url: session.url }), {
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
