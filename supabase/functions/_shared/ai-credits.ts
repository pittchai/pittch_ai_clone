import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";
import Stripe from "https://esm.sh/stripe@18.5.0";

const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 10; // 10 requests per minute per user

// Starter trial limits
const STARTER_TRIAL_AI_CREDITS = 10;
const STARTER_FULL_AI_CREDITS = 500;

interface AICreditsResult {
  allowed: boolean;
  error?: string;
  remaining?: number;
  statusCode?: number;
}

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
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
  }

  // Trial has expired - check Stripe for payment status
  console.log("[AI-CREDITS] Starter trial expired - checking Stripe payment status");
  
  const stripeCustomerId = subscription.stripe_customer_id;
  if (!stripeCustomerId) {
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
  }

  try {
    const activeSubscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'active',
      limit: 1,
    });

    if (activeSubscriptions.data.length > 0) {
      // Payment succeeded! Upgrade limits immediately
      console.log("[AI-CREDITS] Stripe confirmed ACTIVE - upgrading to full Starter limits");
      return { isInTrial: false, shouldUpgrade: true, paymentFailed: false };
    }

    // Check for trialing status
    const trialingSubscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: 'trialing',
      limit: 1,
    });

    if (trialingSubscriptions.data.length > 0) {
      const sub = trialingSubscriptions.data[0];
      if (sub.trial_end && sub.trial_end * 1000 < Date.now()) {
        return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
      }
      return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
    }

    return { isInTrial: true, shouldUpgrade: false, paymentFailed: true };
  } catch (err) {
    console.error("[AI-CREDITS] Error checking Stripe status:", err);
    return { isInTrial: true, shouldUpgrade: false, paymentFailed: false };
  }
}

export async function checkAICredits(userId: string, requiredAmount: number = 5.0): Promise<AICreditsResult> {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  try {
    // Check rate limit first (bot protection)
    const { data: rateLimit, error: rateLimitError } = await supabaseClient
      .from('ai_rate_limits')
      .select('*')
      .eq('user_id', userId)
      .single();

    const now = new Date();
    const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

    if (rateLimit) {
      // Filter timestamps within the window
      const recentTimestamps = (rateLimit.request_timestamps || [])
        .filter((ts: string) => new Date(ts) > windowStart);

      if (recentTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
        return {
          allowed: false,
          error: 'Rate limit exceeded. Please wait a moment before trying again.',
          statusCode: 429
        };
      }
    }

    // Check AI credits and access status
    const { data: subscription, error: subError } = await supabaseClient
      .from('subscriptions')
      .select('ai_credits_used, ai_credits_limit, plan, access_status, is_trial, trial_ends_at, stripe_customer_id')
      .eq('user_id', userId)
      .single();

    if (subError || !subscription) {
      console.error('Failed to fetch subscription:', subError);
      return {
        allowed: false,
        error: 'Unable to verify subscription status.',
        statusCode: 500
      };
    }

    // SECURITY: Verify user has active subscription
    if (subscription.access_status !== 'active') {
      console.log(`Access denied for user ${userId}: access_status=${subscription.access_status}`);
      return {
        allowed: false,
        error: 'Active subscription required. Please subscribe to access AI features.',
        statusCode: 403
      };
    }

    // CRITICAL: Real-time Starter trial verification
    if (subscription.plan === 'starter') {
      const trialStatus = await verifyStarterTrialStatus(
        supabaseClient, stripe, userId, subscription
      );

      if (trialStatus.paymentFailed) {
        console.log(`[AI-CREDITS] Starter trial expired and payment failed for user ${userId}`);
        return {
          allowed: false,
          error: 'Your trial has ended. Please update your payment method to continue.',
          statusCode: 402
        };
      }

      if (trialStatus.shouldUpgrade) {
        // Upgrade limits in database (webhook may have missed this)
        console.log(`[AI-CREDITS] Upgrading Starter limits on-demand for user ${userId}`);
        await supabaseClient
          .from('subscriptions')
          .update({
            is_trial: false,
            ai_credits_limit: STARTER_FULL_AI_CREDITS,
            contacts_limit: 1000,
            emails_limit: 1000,
            unlocks_limit: 1000,
            contacts_used: 0,
            emails_used: 0,
            ai_credits_used: 0,
            unlocks_used: 0,
          })
          .eq('user_id', userId);
        
        // Return with updated limits
        return {
          allowed: true,
          remaining: STARTER_FULL_AI_CREDITS - requiredAmount
        };
      }
    }

    const creditsLimit = Number(subscription.ai_credits_limit) || 0;
    const creditsUsed = Number(subscription.ai_credits_used) || 0;

    // Check if credits are exhausted (covers both free users with 0 limit AND users who've used all their credits)
    if (creditsLimit === 0 || creditsUsed >= creditsLimit) {
      // Differentiate messaging based on plan
      const isFreeUser = subscription.plan === 'free';
      return {
        allowed: false,
        error: isFreeUser 
          ? 'Free AI credits exhausted. Upgrade to Growth or Pro for more credits.'
          : 'Monthly AI credits exhausted. Credits reset at the start of your next billing cycle.',
        remaining: 0,
        statusCode: 402
      };
    }

    // Use atomic RPC to check AND reserve credits in one transaction
    // This prevents race conditions where concurrent requests can exceed limits
    const { data: creditResult, error: creditError } = await supabaseClient
      .rpc('check_and_reserve_ai_credit', { 
        p_user_id: userId, 
        p_amount: requiredAmount 
      });

    if (creditError || !creditResult) {
      console.error('Credit reservation failed:', creditError);
      return { allowed: false, error: 'Failed to verify AI credits.', statusCode: 500 };
    }

    if (!creditResult.allowed) {
      return {
        allowed: false,
        error: 'Monthly AI credits exhausted. Credits reset at the start of your next billing cycle.',
        remaining: creditResult.remaining,
        statusCode: 402
      };
    }

    // Update rate limit timestamps (credits already reserved atomically above)
    await updateRateLimitTimestamps(supabaseClient, userId);

    return {
      allowed: true,
      remaining: creditResult.remaining
    };
  } catch (error) {
    console.error('Error checking AI credits:', error);
    return {
      allowed: false,
      error: 'Failed to verify AI credits.',
      statusCode: 500
    };
  }
}

// Helper to update rate limit timestamps after successful credit check
async function updateRateLimitTimestamps(supabaseClient: any, userId: string): Promise<void> {
  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);

    const { data: existingRate } = await supabaseClient
      .from('ai_rate_limits')
      .select('request_timestamps')
      .eq('user_id', userId)
      .single();

    if (existingRate) {
      // Filter old timestamps and add new one
      const recentTimestamps = (existingRate.request_timestamps || [])
        .filter((ts: string) => new Date(ts) > windowStart);
      recentTimestamps.push(now.toISOString());

      await supabaseClient
        .from('ai_rate_limits')
        .update({ 
          request_timestamps: recentTimestamps,
          updated_at: now.toISOString()
        })
        .eq('user_id', userId);
    } else {
      // Create new rate limit record
      await supabaseClient
        .from('ai_rate_limits')
        .insert({
          user_id: userId,
          request_timestamps: [now.toISOString()],
          updated_at: now.toISOString()
        });
    }
  } catch (error) {
    // Log but don't fail - rate limit update is secondary
    console.error('Error updating rate limit timestamps:', error);
  }
}

// DEPRECATED: Credits are now reserved atomically in checkAICredits
// Keeping for backwards compatibility but should not be used
export async function incrementAICredits(userId: string, amount: number = 5.0): Promise<void> {
  console.warn('[AI-CREDITS] incrementAICredits is deprecated - credits are now reserved atomically in checkAICredits');
  // No-op - credits are already reserved atomically during the check
}
