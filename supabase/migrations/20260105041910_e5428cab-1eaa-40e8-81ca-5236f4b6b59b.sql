-- Update the set_subscription_limits trigger to apply trial limits when is_trial = TRUE regardless of plan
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
    -- Note: usage counters are NOT reset for trial users
    RETURN NEW;
  END IF;

  -- When transitioning FROM trial TO paid plan, reset usage counters
  IF OLD.is_trial = TRUE AND NEW.is_trial = FALSE THEN
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
    NEW.contacts_used := 0;
    NEW.unlocks_used := 0;
  END IF;

  -- Set limits based on plan for paid users
  IF NEW.plan = 'growth' THEN
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
    NEW.contacts_limit := 200;
    NEW.unlocks_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
    NEW.contacts_limit := 500;
    NEW.unlocks_limit := 500;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = FALSE THEN
    -- Free plan (not trial) - minimal limits
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
    NEW.contacts_limit := 0;
    NEW.unlocks_limit := 0;
  END IF;

  RETURN NEW;
END;
$function$;

-- Fix existing trial users who have incorrect limits
UPDATE subscriptions 
SET 
  emails_limit = 10, 
  ai_credits_limit = 5, 
  contacts_limit = 10, 
  unlocks_limit = 10
WHERE is_trial = TRUE AND (emails_limit > 10 OR ai_credits_limit > 5);