-- Remove trial limits logic from set_subscription_limits trigger
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Set limits based on plan only (trials phased out)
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