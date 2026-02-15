-- Update all Growth subscriptions to 100 emails/day limit
UPDATE public.subscriptions 
SET emails_daily_limit = 100
WHERE plan = 'growth';

-- Update all Pro subscriptions to 100 emails/day limit (should already be 100, but ensure consistency)
UPDATE public.subscriptions 
SET emails_daily_limit = 100
WHERE plan = 'pro';

-- Update Trial users to 100 emails/day limit as well
UPDATE public.subscriptions 
SET emails_daily_limit = 100
WHERE is_trial = true;

-- Update the set_subscription_limits function to use 100/day for both Growth and Pro
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Trial users get fixed limits (10 emails, 5 AI credits) regardless of plan - these never reset
  IF NEW.is_trial = TRUE THEN
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 5;
    NEW.contacts_limit := 10;
    NEW.unlocks_limit := 10;
    NEW.emails_daily_limit := 100;  -- 100/day for trial too (Google limit)
    -- Note: usage counters are NOT reset for trial users
    RETURN NEW;
  END IF;

  -- When transitioning FROM trial TO paid plan, reset usage counters
  IF OLD.is_trial = TRUE AND NEW.is_trial = FALSE THEN
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
    NEW.contacts_used := 0;
    NEW.unlocks_used := 0;
    NEW.emails_daily_used := 0;
  END IF;

  -- Set limits based on plan for paid users
  IF NEW.plan = 'growth' THEN
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
    NEW.contacts_limit := 200;
    NEW.unlocks_limit := 200;
    NEW.emails_daily_limit := 100;  -- 100/day for Google limits
  ELSIF NEW.plan = 'pro' THEN
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
    NEW.contacts_limit := 500;
    NEW.unlocks_limit := 500;
    NEW.emails_daily_limit := 100;  -- 100/day for Google limits
  ELSIF NEW.plan = 'free' AND NEW.is_trial = FALSE THEN
    -- Free plan (not trial) - minimal limits
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
    NEW.contacts_limit := 0;
    NEW.unlocks_limit := 0;
    NEW.emails_daily_limit := 0;
  END IF;

  RETURN NEW;
END;
$function$;