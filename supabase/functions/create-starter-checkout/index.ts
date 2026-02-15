import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Starter plan price IDs
const STARTER_PRICE_IDS: Record<string, string> = {
  starter_growth: "price_1SsiXWAb0rSC621auqvjYl2j", // $35/mo
  starter_pro: "price_1Ssr6dAb0rSC621anhw19Gjx",    // $95/mo
};

// Starter trial limits (first 72 hours)
const STARTER_TRIAL_LIMITS = {
  contacts: 10,
  emails: 10,
  emailsDaily: 10,
  aiCredits: 10,
  unlocks: 10,
  unlocksDaily: 10,
};

const logStep = (step: string, details?: any) => {
  const timestamp = new Date().toISOString();
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-STARTER-CHECKOUT][${timestamp}] ${step}${detailsStr}`);
};

const logError = (step: string, error: unknown, context?: any) => {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error(`[CREATE-STARTER-CHECKOUT][${timestamp}] ERROR in ${step}:`, JSON.stringify({
    message: errorMessage,
    context,
  }));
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

    // Parse request body for plan selection
    const body = await req.json().catch(() => ({}));
    const plan = body.plan || "starter_growth";
    
    // Validate plan
    const priceId = STARTER_PRICE_IDS[plan];
    if (!priceId) {
      throw new Error(`Invalid plan: ${plan}. Must be starter_growth or starter_pro`);
    }
    
    logStep("Plan selected", { plan, priceId });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      throw new Error("STRIPE_SECRET_KEY is not set");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header provided");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");

    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Check for existing Stripe customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId: string | undefined;
    
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing Stripe customer", { customerId });

      // Check if customer already has an active subscription
      const existingSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: 'active',
        limit: 1,
      });

      if (existingSubs.data.length > 0) {
        logStep("User already has active subscription", { subscriptionId: existingSubs.data[0].id });
        return new Response(JSON.stringify({ 
          error: "already_subscribed",
          message: "You already have an active subscription."
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }

      // Also check for trialing subscriptions
      const trialingSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: 'trialing',
        limit: 1,
      });

      if (trialingSubs.data.length > 0) {
        logStep("User already has trialing subscription", { subscriptionId: trialingSubs.data[0].id });
        return new Response(JSON.stringify({ 
          error: "already_subscribed",
          message: "You already have an active trial subscription."
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }
    }

    // Calculate trial end date (72 hours from now)
    const trialEndsAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    // Create Stripe checkout session with 3-day trial
    const origin = req.headers.get("origin") || "https://ugc-pitch-pro.lovable.app";
    
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      subscription_data: {
        trial_period_days: 3,
        metadata: {
          supabase_user_id: user.id,
          plan: plan,
          entry: 'starter_checkout',
        },
      },
      success_url: `${origin}/checkout-success?plan=${plan}&entry=starter`,
      cancel_url: `${origin}/get-started`,
      metadata: {
        supabase_user_id: user.id,
        plan: plan,
      },
    });

    logStep("Checkout session created", { 
      sessionId: session.id, 
      url: session.url,
      trialDays: 3,
      trialEndsAt
    });

    // Pre-set the user's subscription to starter trial limits
    // This ensures limits are in place BEFORE the user completes checkout
    const { data: existingSub } = await supabaseClient
      .from('subscriptions')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (existingSub) {
      await supabaseClient
        .from('subscriptions')
        .update({
          plan: plan,
          is_trial: true,
          trial_ends_at: trialEndsAt,
          // Trial limits will be applied by webhook when subscription is created
        })
        .eq('user_id', user.id);
      
      logStep("Pre-set subscription to starter trial", { userId: user.id, plan, trialEndsAt });
    }

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    logError("unhandled", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
