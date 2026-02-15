import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";

export interface AccessCheckResult {
  allowed: boolean;
  error?: string;
  statusCode?: number;
  subscription?: {
    plan: string;
    access_status: string;
    is_trial: boolean;
  };
}

/**
 * Centralized access check for edge functions.
 * Verifies user has an active subscription before allowing access.
 * 
 * @param userId - The user's UUID
 * @returns AccessCheckResult with allowed status and subscription data
 */
export async function checkActiveAccess(userId: string): Promise<AccessCheckResult> {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const { data: subscription, error: subError } = await supabaseClient
      .from('subscriptions')
      .select('plan, access_status, is_trial')
      .eq('user_id', userId)
      .single();

    if (subError || !subscription) {
      console.error('Failed to fetch subscription for access check:', subError);
      return {
        allowed: false,
        error: 'Unable to verify subscription status.',
        statusCode: 500
      };
    }

    // Only allow users with active subscription
    if (subscription.access_status !== 'active') {
      console.log(`Access denied for user ${userId}: access_status=${subscription.access_status}`);
      return {
        allowed: false,
        error: 'Active subscription required. Please subscribe to access this feature.',
        statusCode: 403,
        subscription
      };
    }

    return {
      allowed: true,
      subscription
    };
  } catch (error) {
    console.error('Error checking access:', error);
    return {
      allowed: false,
      error: 'Failed to verify access.',
      statusCode: 500
    };
  }
}

/**
 * Check if user has portfolio access (active OR portfolio_only).
 * Used for portfolio-specific features that are available as a free tier.
 */
export async function checkPortfolioAccess(userId: string): Promise<AccessCheckResult> {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const { data: subscription, error: subError } = await supabaseClient
      .from('subscriptions')
      .select('plan, access_status, is_trial')
      .eq('user_id', userId)
      .single();

    if (subError || !subscription) {
      console.error('Failed to fetch subscription for portfolio access check:', subError);
      return {
        allowed: false,
        error: 'Unable to verify subscription status.',
        statusCode: 500
      };
    }

    // Allow both active and portfolio_only users
    if (subscription.access_status !== 'active' && subscription.access_status !== 'portfolio_only') {
      console.log(`Portfolio access denied for user ${userId}: access_status=${subscription.access_status}`);
      return {
        allowed: false,
        error: 'Please sign up to access the portfolio builder.',
        statusCode: 403,
        subscription
      };
    }

    return {
      allowed: true,
      subscription
    };
  } catch (error) {
    console.error('Error checking portfolio access:', error);
    return {
      allowed: false,
      error: 'Failed to verify access.',
      statusCode: 500
    };
  }
}
