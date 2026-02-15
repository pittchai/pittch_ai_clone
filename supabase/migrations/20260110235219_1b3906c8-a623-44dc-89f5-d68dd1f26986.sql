-- Update the set_subscription_limits trigger function with new limits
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
    NEW.emails_daily_limit := 100;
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
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 250;
    NEW.contacts_limit := 500;
    NEW.unlocks_limit := 500;
    NEW.emails_daily_limit := 100;
  ELSIF NEW.plan = 'pro' THEN
    NEW.emails_limit := 2000;
    NEW.ai_credits_limit := 1000;
    NEW.contacts_limit := 2000;
    NEW.unlocks_limit := 2000;
    NEW.emails_daily_limit := 100;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = FALSE THEN
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
    NEW.contacts_limit := 0;
    NEW.unlocks_limit := 0;
    NEW.emails_daily_limit := 0;
  END IF;

  RETURN NEW;
END;
$function$;

-- Migrate existing Growth subscriptions to new limits
UPDATE subscriptions SET 
  emails_limit = 500,
  ai_credits_limit = 250,
  contacts_limit = 500,
  unlocks_limit = 500
WHERE plan = 'growth' AND is_trial = FALSE;

-- Migrate existing Pro subscriptions to new limits
UPDATE subscriptions SET 
  emails_limit = 2000,
  ai_credits_limit = 1000,
  contacts_limit = 2000,
  unlocks_limit = 2000
WHERE plan = 'pro' AND is_trial = FALSE;