-- Update set_subscription_limits function to give trial users actual limits
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 50;
    NEW.emails_limit := 50;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = true THEN
    -- Free trial gets 10 contacts and 10 emails
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
  ELSE 
    -- Free without trial gets nothing
    NEW.contacts_limit := 0;
    NEW.emails_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD IS NULL OR OLD.plan != NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update existing trial users to have the new limits
UPDATE public.subscriptions 
SET contacts_limit = 10, emails_limit = 10 
WHERE plan = 'free' AND is_trial = true;