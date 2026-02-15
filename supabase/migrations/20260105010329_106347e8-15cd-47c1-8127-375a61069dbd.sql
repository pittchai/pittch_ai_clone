-- Update set_subscription_limits to respect trial status
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- TRIAL users ALWAYS get trial limits regardless of plan
  IF NEW.is_trial = TRUE THEN
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.emails_daily_limit := 10;
    NEW.ai_credits_limit := 10;
    NEW.unlocks_limit := 10;
    NEW.unlocks_daily_limit := 10;
  -- Full plan limits for non-trial users
  ELSIF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
    NEW.emails_daily_limit := 50;
    NEW.ai_credits_limit := 200;
    NEW.unlocks_limit := 200;
    NEW.unlocks_daily_limit := 50;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 500;
    NEW.emails_limit := 500;
    NEW.emails_daily_limit := 100;
    NEW.ai_credits_limit := 500;
    NEW.unlocks_limit := 500;
    NEW.unlocks_daily_limit := 100;
  ELSE
    -- Free plan
    NEW.contacts_limit := 0;
    NEW.emails_limit := 0;
    NEW.emails_daily_limit := 10;
    NEW.ai_credits_limit := 0;
    NEW.unlocks_limit := 10;
    NEW.unlocks_daily_limit := 10;
  END IF;
  
  -- Reset usage counters when plan changes OR when transitioning from trial to active
  IF (OLD.plan IS DISTINCT FROM NEW.plan) OR 
     (OLD.is_trial = TRUE AND NEW.is_trial = FALSE) THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.emails_daily_used := 0;
    NEW.emails_daily_reset_at := now();
    NEW.ai_credits_used := 0;
    NEW.unlocks_used := 0;
    NEW.unlocks_daily_used := 0;
    NEW.unlocks_daily_reset_at := now();
  END IF;
  
  RETURN NEW;
END;
$$;