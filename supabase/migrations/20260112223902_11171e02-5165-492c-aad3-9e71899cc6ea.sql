-- Update the set_subscription_limits trigger function with new limits
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Set limits based on plan only (trials phased out)
  -- Updated Jan 2026 with increased limits
  IF NEW.plan = 'growth' THEN
    NEW.emails_limit := 1000;
    NEW.ai_credits_limit := 500;
    NEW.contacts_limit := 1000;
    NEW.unlocks_limit := 1000;
    NEW.emails_daily_limit := 100;
  ELSIF NEW.plan = 'pro' THEN
    NEW.emails_limit := 3000;
    NEW.ai_credits_limit := 1500;
    NEW.contacts_limit := 3000;
    NEW.unlocks_limit := 3000;
    NEW.emails_daily_limit := 100;
  ELSIF NEW.plan = 'free' THEN
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
    NEW.contacts_limit := 0;
    NEW.unlocks_limit := 0;
    NEW.emails_daily_limit := 0;
  END IF;

  RETURN NEW;
END;
$function$;

-- Upgrade all existing Growth plan subscribers to new limits
UPDATE public.subscriptions
SET 
  contacts_limit = 1000,
  emails_limit = 1000,
  ai_credits_limit = 500,
  unlocks_limit = 1000
WHERE plan = 'growth' AND access_status = 'active';

-- Upgrade all existing Pro plan subscribers to new limits
UPDATE public.subscriptions
SET 
  contacts_limit = 3000,
  emails_limit = 3000,
  ai_credits_limit = 1500,
  unlocks_limit = 3000
WHERE plan = 'pro' AND access_status = 'active';