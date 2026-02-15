import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Product IDs mapping - actual Stripe product IDs
const PRODUCT_TO_PLAN: Record<string, string> = {
  // NEW pricing products (Jan 2026 - $35/$95)
  "prod_TmSa3UmZAQUqsd": "growth",  // Pittch Growth Monthly ($35)
  "prod_TmSa2HYCaoLnI8": "growth",  // Pittch Growth Annual ($294)
  "prod_TmSbJBsPMZZh9V": "pro",     // Pittch Pro Monthly ($95)
  "prod_TmSd3DHty80TUP": "pro",     // Pittch Pro Annual ($798)
  // Starter plan (exclusive to /get-started)
  "prod_TqPMKRQYGhBzCX": "starter", // Pittch Starter Monthly ($35)
  // Previous products (keep for existing subscribers)
  "prod_TkXRGcLp9z798K": "growth",
  "prod_TkXVcrTEjoQhQT": "growth",
  "prod_TkXVjuFglGWEYl": "pro",
  "prod_TkXWfbcvhP8Llo": "pro",
  // Legacy products
  "prod_TcPIGzm67Qxk1J": "growth",
  "prod_TilmtFxa20VFuv": "growth",
  "prod_TcPiDImYWx8JHr": "pro",
};

// Plan limits (Jan 2026 update - aligned with src/config/pricing.ts)
const PLAN_LIMITS: Record<string, { contacts: number; emails: number; emailsDaily: number; aiCredits: number; unlocks: number; unlocksDaily: number }> = {
  growth: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
  pro: { contacts: 3000, emails: 3000, emailsDaily: 100, aiCredits: 1500, unlocks: 3000, unlocksDaily: 100 },
  starter: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
};

// Starter trial limits (first 72 hours - strictly enforced)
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
  console.log(`[CHECK-SUBSCRIPTION][${timestamp}] ${step}${detailsStr}`);
};

const logError = (step: string, error: unknown, context?: any) => {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;
  console.error(`[CHECK-SUBSCRIPTION][${timestamp}] ERROR in ${step}:`, JSON.stringify({
    message: errorMessage,
    stack: errorStack,
    context,
  }));
};

// Log subscription sync anomalies to database for monitoring
const logAnomaly = async (
  supabaseClient: any,
  userId: string,
  userEmail: string | undefined,
  anomalyType: string,
  sourceComponent: string,
  dbAccessStatus: string | null,
  stripeSubscribed: boolean,
  stripePlan: string | null,
  details?: Record<string, any>
) => {
  try {
    await supabaseClient
      .from('subscription_sync_anomalies')
      .insert({
        user_id: userId,
        user_email: userEmail,
        anomaly_type: anomalyType,
        source_component: sourceComponent,
        db_access_status: dbAccessStatus,
        stripe_subscribed: stripeSubscribed,
        stripe_plan: stripePlan,
        details: details || {},
      });
    logStep("Anomaly logged", { anomalyType, sourceComponent, userId });
  } catch (err) {
    logError("anomaly_logging", err, { anomalyType, sourceComponent, userId });
  }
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

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      logError("env_check", new Error("STRIPE_SECRET_KEY is not set"));
      throw new Error("STRIPE_SECRET_KEY is not set");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      logError("auth_header", new Error("No authorization header provided"));
      return new Response(JSON.stringify({ error: "No authorization header provided" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) {
      logError("auth_user", userError, { tokenLength: token.length });
      return new Response(JSON.stringify({ error: `Authentication error: ${userError.message}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    const user = userData.user;
    if (!user?.email) {
      logError("auth_user", new Error("User not authenticated or email not available"), { 
        hasUser: !!user, 
        hasEmail: !!user?.email 
      });
      return new Response(JSON.stringify({ error: "User not authenticated or email not available" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Parse request body for optional session_id
    let sessionId: string | null = null;
    try {
      const body = await req.json();
      sessionId = body?.session_id || null;
      if (sessionId) {
        logStep("Session ID provided", { sessionId });
      }
    } catch {
      // No body or invalid JSON, that's fine
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    logStep("Fetching Stripe customers", { email: user.email });
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    
    if (customers.data.length === 0) {
      logStep("No Stripe customer found, checking local subscription", { email: user.email });
      
      // Check local database for subscription
      const { data: localSub, error: localSubError } = await supabaseClient
        .from('subscriptions')
        .select('plan, status, access_status, billing_period_end, is_trial, trial_ends_at')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (localSubError) {
        logError("local_sub_fetch", localSubError, { userId: user.id });
      }
      
      if (localSub && localSub.access_status === 'active') {
        const isTrial = localSub.is_trial || localSub.status === 'trialing';
        logStep("Found local active subscription", { 
          plan: localSub.plan, 
          isTrial, 
          accessStatus: localSub.access_status,
          billingPeriodEnd: localSub.billing_period_end
        });
        return new Response(JSON.stringify({ 
          subscribed: true, 
          plan: localSub.plan,
          subscription_end: localSub.billing_period_end,
          is_trial: isTrial,
          trial_ends_at: localSub.trial_ends_at,
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
      
      logStep("No active local subscription found, returning free plan", { 
        hasLocalSub: !!localSub, 
        accessStatus: localSub?.access_status 
      });
      return new Response(JSON.stringify({ 
        subscribed: false, 
        plan: "free",
        subscription_end: null,
        is_trial: false,
        trial_ends_at: null,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId, email: user.email });

    // Fetch all subscriptions and look for active OR trialing
    logStep("Fetching Stripe subscriptions", { customerId });
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    });

    logStep("Fetched subscriptions from Stripe", { 
      count: subscriptions.data.length,
      subscriptions: subscriptions.data.map((s: { id: string; status: string; items: { data: Array<{ price: { product: string } }> } }) => ({ 
        id: s.id, 
        status: s.status,
        productId: s.items?.data?.[0]?.price?.product
      }))
    });

    // Find active OR trialing subscription
    const activeSubscription = subscriptions.data.find(
      (s: { status: string }) => s.status === 'active' || s.status === 'trialing'
    );

    let plan = "free";
    let subscriptionEnd = null;
    let stripeSubscriptionId = null;
    let isTrial = false;
    let trialEndsAt = null;

    if (activeSubscription) {
      isTrial = activeSubscription.status === 'trialing';
      
      // Get trial end date if trialing
      if (activeSubscription.trial_end) {
        trialEndsAt = new Date(activeSubscription.trial_end * 1000).toISOString();
      }

      // Safe date conversion with fallback
      try {
        if (activeSubscription.current_period_end) {
          subscriptionEnd = new Date(activeSubscription.current_period_end * 1000).toISOString();
        } else {
          subscriptionEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
          logStep("No current_period_end, using fallback date", { 
            subscriptionId: activeSubscription.id,
            fallbackDate: subscriptionEnd
          });
        }
      } catch (dateError) {
        logError("date_conversion", dateError, { 
          subscriptionId: activeSubscription.id,
          rawPeriodEnd: activeSubscription.current_period_end 
        });
        subscriptionEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      }

      stripeSubscriptionId = activeSubscription.id;
      
      const productId = activeSubscription.items.data[0]?.price?.product as string;
      plan = PRODUCT_TO_PLAN[productId] || "growth";
      
      if (!PRODUCT_TO_PLAN[productId]) {
        logStep("Unknown product ID, defaulting to growth", { 
          productId, 
          knownProducts: Object.keys(PRODUCT_TO_PLAN) 
        });
      }
      
      // CRITICAL: For Starter plan, check if trial has expired and verify limits
      const isStarterTrial = plan === 'starter' && isTrial;
      let effectiveLimits = PLAN_LIMITS[plan] || PLAN_LIMITS.growth;
      
      if (isStarterTrial) {
        // Check if trial has actually ended based on trial_end timestamp
        const trialEndTimestamp = activeSubscription.trial_end ? activeSubscription.trial_end * 1000 : null;
        if (trialEndTimestamp && Date.now() < trialEndTimestamp) {
          // Still in trial period - use restricted limits
          effectiveLimits = STARTER_TRIAL_LIMITS;
          logStep("Starter trial active - applying RESTRICTED limits", { 
            trialEndsAt: new Date(trialEndTimestamp).toISOString(),
            limits: effectiveLimits 
          });
        } else {
          // Trial has ended - use full limits
          isTrial = false;
          effectiveLimits = PLAN_LIMITS.starter;
          logStep("Starter trial ended - applying full limits", { limits: effectiveLimits });
        }
      }

      logStep("Subscription found", { 
        subscriptionId: activeSubscription.id, 
        status: activeSubscription.status, 
        plan, 
        productId,
        isTrial,
        isStarterTrial,
        trialEndsAt,
        subscriptionEnd
      });

      // Use effective limits (accounts for Starter trial restrictions)
      const limits = effectiveLimits;

      // Check if we need to detect trial→active transition that was missed by webhook
      logStep("Checking current local subscription state", { userId: user.id });
      const { data: currentSub, error: currentSubError } = await supabaseClient
        .from('subscriptions')
        .select('is_trial, unlocks_used, emails_used, ai_credits_used, contacts_used, plan, access_status')
        .eq('user_id', user.id)
        .single();

      if (currentSubError) {
        logError("current_sub_fetch", currentSubError, { userId: user.id });
      }

      let resetUsage = false;
      if (currentSub && currentSub.is_trial === true && !isTrial) {
        // Subscription transitioned from trial to active but webhook was missed - reset usage
        logStep("Detected trial→active transition (missed webhook)", {
          localIsTrial: currentSub.is_trial,
          stripeIsTrial: isTrial,
          localPlan: currentSub.plan,
          newPlan: plan,
          currentUsage: {
            unlocks: currentSub.unlocks_used,
            emails: currentSub.emails_used,
            aiCredits: currentSub.ai_credits_used,
            contacts: currentSub.contacts_used
          }
        });
        resetUsage = true;
      }

      // Log anomaly if DB shows non-active but Stripe has active subscription
      if (currentSub && currentSub.access_status !== 'active' && activeSubscription) {
        await logAnomaly(
          supabaseClient,
          user.id,
          user.email,
          'stale_db_active_stripe',
          'check-subscription',
          currentSub.access_status,
          true,
          plan,
          {
            db_plan: currentSub.plan,
            stripe_subscription_id: activeSubscription.id,
            stripe_status: activeSubscription.status,
            message: 'DB showed non-active status but Stripe has active subscription - correcting now'
          }
        );
      }

      // Build update data
      const updateData: Record<string, any> = {
        plan: plan,
        stripe_customer_id: customerId,
        stripe_subscription_id: stripeSubscriptionId,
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

      // Reset usage counters if this is a missed trial→active transition
      if (resetUsage) {
        updateData.contacts_used = 0;
        updateData.emails_used = 0;
        updateData.ai_credits_used = 0;
        updateData.unlocks_used = 0;
        logStep("Usage counters will be reset due to missed webhook transition");
      }

      // Update the local subscription record
      logStep("Updating local subscription record", { userId: user.id, updateFields: Object.keys(updateData) });
      const { error: updateError } = await supabaseClient
        .from('subscriptions')
        .update(updateData)
        .eq('user_id', user.id);

      if (updateError) {
        logError("subscription_update", updateError, { userId: user.id, updateData });
      } else {
        logStep("Successfully updated subscription", { plan, isTrial, limits, usageReset: resetUsage });
      }
    } else {
      logStep("No active or trialing subscription found in Stripe", { 
        customerId,
        allStatuses: subscriptions.data.map((s: { status: string }) => s.status)
      });

      // Check if user is on free or pending plan before revoking
      const { data: currentSub } = await supabaseClient
        .from('subscriptions')
        .select('plan, access_status')
        .eq('user_id', user.id)
        .single();

      // Skip revocation for free plan users and pending_subscription users
      // These users signed up via /get-started and should retain their free access
      if (currentSub?.plan === 'free' || currentSub?.plan === 'pending') {
        logStep("Skipping revocation - user is on free/pending plan", { 
          plan: currentSub?.plan,
          accessStatus: currentSub?.access_status
        });
      } else {
        // REVOKE ACCESS: User has a Stripe customer but no active subscription
        // Only revoke if they currently have access (don't change pending_subscription users)
        const { error: revokeError } = await supabaseClient
          .from('subscriptions')
          .update({
            access_status: 'canceled',
            status: 'canceled',
            is_trial: false,
          })
          .eq('user_id', user.id)
          .in('access_status', ['active', 'trial']); // Only revoke if currently has access

        if (revokeError) {
          logError("access_revocation", revokeError, { userId: user.id });
        } else {
          logStep("Access revoked - no active Stripe subscription found");
        }
      }
    }

    const hasActiveSubscription = !!activeSubscription;
    logStep("Returning response", { 
      subscribed: hasActiveSubscription, 
      plan,
      isTrial,
      subscription_end: subscriptionEnd 
    });

    return new Response(JSON.stringify({
      subscribed: hasActiveSubscription,
      plan,
      subscription_end: subscriptionEnd,
      is_trial: isTrial,
      trial_ends_at: trialEndsAt,
    }), {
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
