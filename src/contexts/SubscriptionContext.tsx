import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface SubscriptionLimits {
  contacts: number;
  emails: number;
  emailsDaily: number;
  aiCredits: number;
  unlocks: number;
  unlocksDaily: number;
}

interface SubscriptionUsage {
  contactsUsed: number;
  emailsUsed: number;
  emailsDailyUsed: number;
  aiCreditsUsed: number;
  unlocksUsed: number;
  unlocksDailyUsed: number;
}

type AccessStatus = 'pending_subscription' | 'active' | 'trial' | 'payment_failed' | 'canceled' | 'portfolio_only';

export interface SubscriptionData {
  subscription: any;
  plan: 'free' | 'growth' | 'pro' | 'starter';
  isFreeUser: boolean;
  isPaid: boolean;
  limits: SubscriptionLimits;
  usage: SubscriptionUsage;
  remaining: { contacts: number; emails: number; emailsDaily: number; aiCredits: number; unlocks: number; unlocksDaily: number };
  canFindContacts: boolean;
  canSendEmails: boolean;
  canUseMultipleCategories: boolean;
  canUseEmailSequences: boolean;
  canViewContactDetails: boolean;
  canGeneratePitch: boolean;
  canUseAI: boolean;
  canUnlockEmails: boolean;
  // New flag for PLG: Free users can see UI but not execute actions
  canExecuteActions: boolean;
  viewableContactsLimit: number;
  tierContactLimit: number;
  loading: boolean;
  initialSyncComplete: boolean;
  accessStatus: AccessStatus;
  hasActiveAccess: boolean;
  isBlocked: boolean;
  isPortfolioOnly: boolean;
  isTrial: boolean;
  trialEndsAt: string | null;
  trialLimitReached: boolean;
  dailyLimitReached: boolean;
  dailyUnlockLimitReached: boolean;
  // Starter-specific fields
  isStarterPlan: boolean;
  isStarterTrial: boolean;
  starterTrialHoursRemaining: number | null;
  refetch: () => Promise<void>;
}

// Tier-based limits for viewing contact details
const TIER_CONTACT_LIMITS = {
  free: 0,
  starter: 1000,
  growth: 1000,
  pro: 3000,
};

// Starter trial limits (first 72 hours - strictly enforced)
const STARTER_TRIAL_LIMITS = { contacts: 10, emails: 10, emailsDaily: 10, aiCredits: 10, unlocks: 10, unlocksDaily: 10 };

// Trial limits for legacy trial users (no new trials)
const TRIAL_LIMITS = { contacts: 10, emails: 10, emailsDaily: 10, aiCredits: 5, unlocks: 10, unlocksDaily: 10 };

// Plan limits (Jan 2026 update - increased limits)
const PLAN_LIMITS = {
  free: { contacts: 0, emails: 0, emailsDaily: 0, aiCredits: 0, unlocks: 0, unlocksDaily: 0 },
  starter: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
  growth: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
  pro: { contacts: 3000, emails: 3000, emailsDaily: 100, aiCredits: 1500, unlocks: 3000, unlocksDaily: 100 },
};

// Helper to check if a timestamp is from today (UTC)
const isFromToday = (timestamp: string | null): boolean => {
  if (!timestamp) return false;
  const resetDate = new Date(timestamp).toISOString().split('T')[0];
  const todayDate = new Date().toISOString().split('T')[0];
  return resetDate === todayDate;
};

// Key for caching last Stripe sync time
const STRIPE_SYNC_CACHE_KEY = 'pittch_stripe_sync_ts';
const STRIPE_SYNC_COOLDOWN_MS = 1 * 60 * 1000; // 1 minute (reduced from 5 for faster sync)

const defaultSubscriptionData: SubscriptionData = {
  subscription: null,
  plan: 'free',
  isFreeUser: true,
  isPaid: false,
  limits: { contacts: 0, emails: 0, emailsDaily: 0, aiCredits: 0, unlocks: 0, unlocksDaily: 0 },
  usage: { contactsUsed: 0, emailsUsed: 0, emailsDailyUsed: 0, aiCreditsUsed: 0, unlocksUsed: 0, unlocksDailyUsed: 0 },
  remaining: { contacts: 0, emails: 0, emailsDaily: 0, aiCredits: 0, unlocks: 0, unlocksDaily: 0 },
  canFindContacts: false,
  canSendEmails: false,
  canUseMultipleCategories: false,
  canUseEmailSequences: false,
  canViewContactDetails: false,
  canGeneratePitch: false,
  canUseAI: false,
  canUnlockEmails: false,
  canExecuteActions: false,
  viewableContactsLimit: 0,
  tierContactLimit: 0,
  loading: true,
  initialSyncComplete: false,
  accessStatus: 'pending_subscription',
  hasActiveAccess: false,
  isBlocked: true,
  isPortfolioOnly: false,
  isTrial: false,
  trialEndsAt: null,
  trialLimitReached: false,
  dailyLimitReached: false,
  dailyUnlockLimitReached: false,
  // Starter-specific
  isStarterPlan: false,
  isStarterTrial: false,
  starterTrialHoursRemaining: null,
  refetch: async () => {},
};

const SubscriptionContext = createContext<SubscriptionData>(defaultSubscriptionData);

export const useSubscriptionContext = () => useContext(SubscriptionContext);

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider = ({ children }: SubscriptionProviderProps) => {
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [initialSyncComplete, setInitialSyncComplete] = useState(false);

  // Preview mode: simulate Pro plan (set to true for development only)
  const isPreviewMode = false;

  // Check if we should sync with Stripe (cooldown-based)
  const shouldSyncWithStripe = (): boolean => {
    try {
      const lastSync = localStorage.getItem(STRIPE_SYNC_CACHE_KEY);
      if (!lastSync) return true;
      const elapsed = Date.now() - parseInt(lastSync, 10);
      return elapsed > STRIPE_SYNC_COOLDOWN_MS;
    } catch {
      return true;
    }
  };

  const syncWithStripe = async (): Promise<any> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        const { data, error } = await supabase.functions.invoke('check-subscription', {
          headers: { Authorization: `Bearer ${session.access_token}` }
        });
        if (error) {
          console.error('Error syncing with Stripe:', error);
          return null;
        }
        // Mark sync time in localStorage
        try {
          localStorage.setItem(STRIPE_SYNC_CACHE_KEY, Date.now().toString());
        } catch { /* ignore storage errors */ }
        return data;
      }
    } catch (error) {
      console.error('Error syncing with Stripe:', error);
    }
    return null;
  };

  const fetchSubscription = useCallback(async (forceStripeSync = false) => {
    if (isPreviewMode) {
      // Mock Pro subscription for preview
      setSubscription({
        plan: 'pro',
        is_trial: false,
        access_status: 'active',
        contacts_limit: 1000,
        emails_limit: 1000,
        emails_daily_limit: 100,
        ai_credits_limit: 1000,
        unlocks_limit: 1000,
        unlocks_daily_limit: 100,
        contacts_used: 0,
        emails_used: 0,
        emails_daily_used: 0,
        ai_credits_used: 0,
        unlocks_used: 0,
        unlocks_daily_used: 0,
      });
      setLoading(false);
      setInitialSyncComplete(true);
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      // STEP 1: Load from database FIRST (instant) - this makes UI responsive immediately
      const { data: dbData } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (dbData) {
        console.log('[SubscriptionContext] DB data loaded (instant):', dbData?.plan);
        setSubscription(dbData);
        setLoading(false); // UI can render immediately!
        setInitialSyncComplete(true);
      }
      
      // STEP 2: Sync with Stripe in BACKGROUND (non-blocking) - only if cooldown passed OR force requested
      const shouldSync = forceStripeSync || (dbData && shouldSyncWithStripe());
      if (shouldSync) {
        if (forceStripeSync) {
          // Force sync: bypass cooldown by clearing the cache
          try {
            localStorage.removeItem(STRIPE_SYNC_CACHE_KEY);
          } catch { /* ignore storage errors */ }
          console.log('[SubscriptionContext] Force sync requested, bypassing cooldown');
        }
        // Use setTimeout to not block the render
        setTimeout(async () => {
          console.log('[SubscriptionContext] Starting background Stripe sync...');
          const stripeData = await syncWithStripe();
          console.log('[SubscriptionContext] Background Stripe sync complete:', stripeData?.plan);
          
          // Only refetch if Stripe returned different data
          if (stripeData && (stripeData.plan !== dbData?.plan || stripeData.subscribed !== (dbData?.access_status === 'active'))) {
            console.log('[SubscriptionContext] Stripe data differs, refetching...');
            const { data: updatedData } = await supabase
              .from('subscriptions')
              .select('*')
              .eq('user_id', user.id)
              .single();
            if (updatedData) {
              setSubscription(updatedData);
            }
          }
        }, 100); // Small delay to prioritize UI render
      } else if (dbData) {
        console.log('[SubscriptionContext] Skipping Stripe sync (cooldown active)');
      }
      
      // If no DB data yet, fall back to blocking sync (new users)
      if (!dbData) {
        await syncWithStripe();
        const { data: newData } = await supabase
          .from('subscriptions')
          .select('*')
          .eq('user_id', user.id)
          .single();
        setSubscription(newData);
        setLoading(false);
        setInitialSyncComplete(true);
      }
    } else {
      setLoading(false);
      setInitialSyncComplete(true);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    fetchSubscription();
  }, [fetchSubscription]);

  // Compute derived state
  const plan = (subscription?.plan || 'free') as 'free' | 'growth' | 'pro' | 'starter';
  const isPaid = plan === 'growth' || plan === 'pro' || plan === 'starter';
  const isFreeUser = plan === 'free';

  // Access status for hard paywall - 'active' and 'portfolio_only' have access
  const accessStatus = (subscription?.access_status || 'pending_subscription') as AccessStatus;
  const hasActiveAccess = accessStatus === 'active' || accessStatus === 'portfolio_only';
  const isPortfolioOnly = accessStatus === 'portfolio_only';
  const isBlocked = !hasActiveAccess;

  // Trial specific fields - paid users are NEVER treated as trial (even with Stripe 'trialing' status for promo periods)
  // EXCEPTION: Starter plan has a real trial with restricted limits
  const isStarterPlan = plan === 'starter';
  const isStarterTrial = isStarterPlan && (subscription?.is_trial === true || subscription?.status === 'trialing');
  const isTrial = !isPaid && (subscription?.is_trial === true || subscription?.status === 'trialing');
  const trialEndsAt = subscription?.trial_ends_at || null;

  // Calculate Starter trial hours remaining
  let starterTrialHoursRemaining: number | null = null;
  if (isStarterTrial && trialEndsAt) {
    const trialEndDate = new Date(trialEndsAt);
    const hoursRemaining = Math.max(0, Math.floor((trialEndDate.getTime() - Date.now()) / (1000 * 60 * 60)));
    starterTrialHoursRemaining = hoursRemaining;
  }

  // Get limits from subscription or default from plan
  // CRITICAL: Starter trial uses restricted limits
  let effectivePlanLimits = PLAN_LIMITS[plan];
  if (isStarterTrial && starterTrialHoursRemaining !== null && starterTrialHoursRemaining > 0) {
    effectivePlanLimits = STARTER_TRIAL_LIMITS;
  }

  const limits: SubscriptionLimits = {
    contacts: subscription?.contacts_limit ?? effectivePlanLimits.contacts,
    emails: subscription?.emails_limit ?? effectivePlanLimits.emails,
    emailsDaily: subscription?.emails_daily_limit ?? effectivePlanLimits.emailsDaily,
    aiCredits: Number(subscription?.ai_credits_limit) ?? effectivePlanLimits.aiCredits,
    unlocks: subscription?.unlocks_limit ?? effectivePlanLimits.unlocks,
    unlocksDaily: subscription?.unlocks_daily_limit ?? effectivePlanLimits.unlocksDaily,
  };

  // Only count daily usage if the reset timestamp is from today (UTC)
  const usage: SubscriptionUsage = {
    contactsUsed: subscription?.contacts_used || 0,
    emailsUsed: subscription?.emails_used || 0,
    emailsDailyUsed: isFromToday(subscription?.emails_daily_reset_at) 
      ? (subscription?.emails_daily_used || 0) 
      : 0,
    aiCreditsUsed: Number(subscription?.ai_credits_used) || 0,
    unlocksUsed: subscription?.unlocks_used || 0,
    unlocksDailyUsed: isFromToday(subscription?.unlocks_daily_reset_at) 
      ? (subscription?.unlocks_daily_used || 0) 
      : 0,
  };

  const remaining = {
    contacts: Math.max(0, limits.contacts - usage.contactsUsed),
    emails: Math.max(0, limits.emails - usage.emailsUsed),
    emailsDaily: Math.max(0, limits.emailsDaily - usage.emailsDailyUsed),
    aiCredits: Math.max(0, limits.aiCredits - usage.aiCreditsUsed),
    unlocks: Math.max(0, limits.unlocks - usage.unlocksUsed),
    unlocksDaily: Math.max(0, limits.unlocksDaily - usage.unlocksDailyUsed),
  };

  // Daily limit reached flags
  const dailyLimitReached = remaining.emailsDaily <= 0;
  const dailyUnlockLimitReached = remaining.unlocksDaily <= 0;

  // Trial limit reached - check if trial user has exhausted their limits
  const trialLimitReached = (isTrial || isStarterTrial) && (remaining.emails <= 0 || remaining.aiCredits <= 0);

  // Tier-based contact visibility limit (not based on usage)
  const tierContactLimit = TIER_CONTACT_LIMITS[plan];

  // AI features require paid subscription OR trial with remaining credits and active access
  // For free users: they can USE AI until credits run out (10 free credits)
  const canUseAI = hasActiveAccess && remaining.aiCredits > 0;

  // Can unlock emails if paid/trial and has remaining unlocks
  const canUnlockEmails = hasActiveAccess && (isPaid || isTrial || isStarterTrial) && remaining.unlocks > 0 && remaining.unlocksDaily > 0;

  // Can send emails = has access + paid/trial (no longer checks email quotas - unlimited to unlocked brands)
  const canSendEmails = hasActiveAccess && (isPaid || isTrial || isStarterTrial);

  // NEW: Can execute actions = has access AND is paid (not free user)
  // Free users can see everything but are blocked at execution
  const canExecuteActions = hasActiveAccess && !isFreeUser;

  const value: SubscriptionData = {
    subscription,
    plan,
    isFreeUser,
    isPaid,
    limits,
    usage,
    remaining,
    // All feature flags now require active access
    canFindContacts: hasActiveAccess && isPaid,
    canSendEmails,
    canUseMultipleCategories: hasActiveAccess && plan === 'pro',
    canUseEmailSequences: hasActiveAccess && plan === 'pro',
    canViewContactDetails: hasActiveAccess && isPaid,
    canGeneratePitch: hasActiveAccess && isPaid,
    canUseAI,
    canUnlockEmails,
    canExecuteActions,
    viewableContactsLimit: tierContactLimit,
    tierContactLimit,
    loading,
    initialSyncComplete,
    // Hard paywall fields
    accessStatus,
    hasActiveAccess,
    isBlocked,
    isPortfolioOnly,
    // Trial specific
    isTrial,
    trialEndsAt,
    trialLimitReached,
    // Daily limit flags
    dailyLimitReached,
    dailyUnlockLimitReached,
    // Starter-specific fields
    isStarterPlan,
    isStarterTrial,
    starterTrialHoursRemaining,
    refetch: fetchSubscription,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};
