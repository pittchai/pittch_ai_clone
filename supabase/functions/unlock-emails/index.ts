import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[UNLOCK-EMAILS] ${step}${detailsStr}`);
};

interface UnlockRequest {
  emails: Array<{ email: string; brandName: string }>;
}

// Starter trial limits
const STARTER_TRIAL_LIMITS = {
  unlocks: 10,
  unlocksDaily: 10,
};

// Full Starter plan limits
const STARTER_FULL_LIMITS = {
  unlocks: 1000,
  unlocksDaily: 100,
};

// Verify Starter trial status and handle on-demand upgrade
async function verifyStarterTrialStatus(
  supabaseClient: any,
  stripe: Stripe,
  userId: string,
  subscription: any
): Promise<{ isInTrial: boolean; shouldUpgrade: boolean; paymentFailed: boolean }> {
  // If not a starter plan or not marked as trial, skip
  if (subscription.plan !== 'starter' || !subscription.is_trial) {
    return { isInTrial: false, shouldUpgrade: false, paymentFailed: false };
  }

  const now = new Date();
  const trialEndsAt = subscription.trial_ends_at ? new Date(subscription.trial_ends_at) : null;

  // Trial still active (within 72 hours)
  if (trialEndsAt && now < trialEndsAt) {
    logStep("Starter trial still active", { trialEndsAt: trialEndsAt.toISOString(), now: now.toISOString() });
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
  }

  // Trial has expired - check Stripe for payment status
  logStep("Starter trial expired - checking Stripe payment status");
  
  const stripeCustomerId = subscription.stripe_customer_id;
  if (!stripeCustomerId) {
    logStep("No Stripe customer ID found - treating as payment failed");
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
  }

  try {
    // Check for active subscription in Stripe
    const activeSubscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'active',
      limit: 1,
    });

    if (activeSubscriptions.data.length > 0) {
      // Payment succeeded! Upgrade limits immediately
      logStep("Stripe confirmed ACTIVE - upgrading to full Starter limits");
      return { isInTrial: false, shouldUpgrade: true, paymentFailed: false };
    }

    // Check for trialing status (still in Stripe trial but might be about to charge)
    const trialingSubscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'trialing',
      limit: 1,
    });

    if (trialingSubscriptions.data.length > 0) {
      const sub = trialingSubscriptions.data[0];
      // Check if Stripe trial has ended
      if (sub.trial_end && sub.trial_end * 1000 < Date.now()) {
        // Stripe trial ended but status still 'trialing' - payment pending
        logStep("Stripe trial ended but still marked trialing - payment pending");
        return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
      }
      // Still in Stripe trial period
      logStep("Still in Stripe trial period");
      return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
    }

    // No active or trialing subscription - payment likely failed
    logStep("No active/trialing subscription in Stripe - payment failed");
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
  } catch (err) {
    logStep("Error checking Stripe status", { error: err instanceof Error ? err.message : String(err) });
    // Fail safe - treat as still in trial
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  try {
    logStep("Function started");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user) throw new Error("User not authenticated");
    logStep("User authenticated", { userId: user.id });

    const body: UnlockRequest = await req.json();
    const { emails } = body;

    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      throw new Error("No emails provided to unlock");
    }

    logStep("Unlock request received", { count: emails.length });

    // Fetch user's subscription
    let { data: subscription, error: subError } = await supabaseClient
      .from('subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (subError || !subscription) {
      throw new Error("Subscription not found");
    }

    // SECURITY: Verify user has an active subscription before allowing unlocks
    if (subscription.access_status !== 'active') {
      logStep("Access denied - inactive subscription", { accessStatus: subscription.access_status });
      return new Response(JSON.stringify({
        error: "Active subscription required",
        code: "NO_ACTIVE_SUBSCRIPTION",
        message: "You need an active subscription to unlock emails. Please subscribe to continue."
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    // CRITICAL: Real-time Starter trial verification
    if (subscription.plan === 'starter') {
      const trialStatus = await verifyStarterTrialStatus(
        supabaseClient, stripe, user.id, subscription
      );

      if (trialStatus.paymentFailed) {
        logStep("Starter trial expired and payment failed - blocking access");
        return new Response(JSON.stringify({
          error: "Payment required",
          code: "PAYMENT_REQUIRED",
          message: "Your trial has ended. Please update your payment method to continue.",
          redirect: "/subscribe"
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 402,
        });
      }

      if (trialStatus.shouldUpgrade) {
        // Upgrade limits in database (webhook may have missed this)
        logStep("Upgrading Starter limits on-demand (missed webhook)");
        const { error: upgradeError } = await supabaseClient
          .from('subscriptions')
          .update({
            is_trial: false,
            contacts_limit: STARTER_FULL_LIMITS.unlocks,
            emails_limit: STARTER_FULL_LIMITS.unlocks,
            emails_daily_limit: STARTER_FULL_LIMITS.unlocksDaily,
            ai_credits_limit: 500,
            unlocks_limit: STARTER_FULL_LIMITS.unlocks,
            unlocks_daily_limit: STARTER_FULL_LIMITS.unlocksDaily,
            // Reset usage counters for the new billing period
            contacts_used: 0,
            emails_used: 0,
            ai_credits_used: 0,
            unlocks_used: 0,
          })
          .eq('user_id', user.id);

        if (upgradeError) {
          logStep("Error upgrading limits", { error: upgradeError.message });
        } else {
          // Refresh subscription data
          const { data: refreshedSub } = await supabaseClient
            .from('subscriptions')
            .select('*')
            .eq('user_id', user.id)
            .single();
          if (refreshedSub) {
            subscription = refreshedSub;
          }
          logStep("Upgraded Starter to full limits on-demand", { userId: user.id });
        }
      }
    }

    const isTrial = subscription.is_trial === true || subscription.status === 'trialing';
    
    logStep("Subscription fetched", { 
      plan: subscription.plan,
      isTrial,
      unlocksUsed: subscription.unlocks_used,
      unlocksLimit: subscription.unlocks_limit,
      unlocksDailyUsed: subscription.unlocks_daily_used,
      unlocksDailyLimit: subscription.unlocks_daily_limit
    });

    // Smart daily reset - check if we need to reset daily counter
    const now = new Date();
    const lastReset = subscription.unlocks_daily_reset_at ? new Date(subscription.unlocks_daily_reset_at) : null;
    let currentDailyUsed = subscription.unlocks_daily_used || 0;

    if (lastReset) {
      const lastResetDate = lastReset.toISOString().split('T')[0];
      const todayDate = now.toISOString().split('T')[0];
      
      if (lastResetDate !== todayDate) {
        logStep("Resetting daily counter", { lastReset: lastResetDate, today: todayDate });
        currentDailyUsed = 0;
        
        await supabaseClient
          .from('subscriptions')
          .update({
            unlocks_daily_used: 0,
            unlocks_daily_reset_at: now.toISOString()
          })
          .eq('user_id', user.id);
      }
    }

    // Check limits
    const monthlyUsed = subscription.unlocks_used || 0;
    const monthlyLimit = subscription.unlocks_limit || 0;
    const dailyLimit = subscription.unlocks_daily_limit || 0;

    const remainingMonthly = Math.max(0, monthlyLimit - monthlyUsed);
    const remainingDaily = Math.max(0, dailyLimit - currentDailyUsed);

    logStep("Limit check", { remainingMonthly, remainingDaily });

    if (remainingMonthly <= 0) {
      return new Response(JSON.stringify({
        error: "Monthly unlock limit reached",
        code: "MONTHLY_LIMIT_REACHED",
        message: `You've used all ${monthlyLimit} email unlocks this month. Upgrade your plan for more.`
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 429,
      });
    }

    if (remainingDaily <= 0) {
      return new Response(JSON.stringify({
        error: "Daily unlock limit reached",
        code: "DAILY_LIMIT_REACHED",
        message: `You've reached your daily limit of ${dailyLimit} email unlocks. Try again tomorrow.`
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 429,
      });
    }

    // STEP 1: Normalize ALL emails to lowercase for consistent matching
    const allEmailAddresses = emails.map(e => e.email.toLowerCase());
    
    logStep("Processing unlocks", { requested: emails.length });

    // STEP 2: Check ALL requested emails for already-unlocked (BEFORE capping)
    const { data: existingUnlocks } = await supabaseClient
      .from('unlocked_emails')
      .select('email')
      .eq('user_id', user.id)
      .in('email', allEmailAddresses);

    const alreadyUnlocked = new Set(
      (existingUnlocks || []).map(e => e.email.toLowerCase())
    );
    
    // STEP 3: Get user's campaigns to check contacted emails correctly
    const { data: userCampaigns } = await supabaseClient
      .from('campaigns')
      .select('id')
      .eq('user_id', user.id);

    const userCampaignIds = (userCampaigns || []).map((c: any) => c.id);

    // STEP 4: Check which emails have already been contacted BY THIS USER (grandfathered - don't consume quota)
    let contactedEmailsData: any[] = [];
    if (userCampaignIds.length > 0) {
      const { data } = await supabaseClient
        .from('email_sequences')
        .select('brands!inner(decision_maker_email)')
        .in('campaign_id', userCampaignIds)
        .in('brands.decision_maker_email', allEmailAddresses)
        .not('sent_at', 'is', null);
      
      contactedEmailsData = data || [];
    }

    const alreadyContacted = new Set(
      contactedEmailsData
        .filter((e: any) => e.brands?.decision_maker_email)
        .map((e: any) => e.brands.decision_maker_email.toLowerCase())
    );

    // STEP 5: Filter out both already unlocked AND already contacted FIRST
    const trulyNewEmails = emails.filter(e => {
      const normalizedEmail = e.email.toLowerCase();
      return !alreadyUnlocked.has(normalizedEmail) && !alreadyContacted.has(normalizedEmail);
    });

    logStep("Filtered emails", { 
      alreadyUnlocked: alreadyUnlocked.size, 
      alreadyContacted: alreadyContacted.size,
      trulyNew: trulyNewEmails.length 
    });

    // STEP 6: NOW cap based on remaining limits (only for truly new emails)
    const maxToUnlock = Math.min(trulyNewEmails.length, remainingMonthly, remainingDaily);
    const emailsToUnlock = trulyNewEmails.slice(0, maxToUnlock);

    if (emailsToUnlock.length === 0) {
      const reason = alreadyContacted.size > 0 
        ? "All selected emails are already available (previously contacted or unlocked)"
        : "All selected emails are already unlocked";
      return new Response(JSON.stringify({
        success: true,
        unlocked: 0,
        alreadyUnlocked: alreadyUnlocked.size,
        alreadyContacted: alreadyContacted.size,
        message: reason,
        remaining: {
          daily: remainingDaily,
          monthly: remainingMonthly
        }
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // STEP 7: Insert with lowercase emails and use upsert for safety
    const insertData = emailsToUnlock.map(e => ({
      user_id: user.id,
      email: e.email.toLowerCase(),
      brand_name: e.brandName
    }));

    const { error: insertError } = await supabaseClient
      .from('unlocked_emails')
      .upsert(insertData, { 
        onConflict: 'user_id,email',
        ignoreDuplicates: true 
      });

    if (insertError) {
      logStep("Insert error", { error: insertError.message });
      throw new Error(`Failed to unlock emails: ${insertError.message}`);
    }

    // Update subscription usage counters
    // For trial users, also update emails_used (they share the same limit)
    const updateData: Record<string, any> = {
      unlocks_used: monthlyUsed + emailsToUnlock.length,
      unlocks_daily_used: currentDailyUsed + emailsToUnlock.length,
      unlocks_daily_reset_at: now.toISOString()
    };

    // Note: emails_used is only incremented when emails are actually SENT (in send-pitch-emails)
    // This allows trial users to unlock emails first, then send to them separately

    const { error: updateError } = await supabaseClient
      .from('subscriptions')
      .update(updateData)
      .eq('user_id', user.id);

    if (updateError) {
      logStep("Update error", { error: updateError.message });
    }

    logStep("Unlock complete", { unlocked: emailsToUnlock.length });

    return new Response(JSON.stringify({
      success: true,
      unlocked: emailsToUnlock.length,
      alreadyUnlocked: alreadyUnlocked.size,
      message: `Successfully unlocked ${emailsToUnlock.length} email${emailsToUnlock.length !== 1 ? 's' : ''}`,
      remaining: {
        daily: remainingDaily - emailsToUnlock.length,
        monthly: remainingMonthly - emailsToUnlock.length
      }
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
