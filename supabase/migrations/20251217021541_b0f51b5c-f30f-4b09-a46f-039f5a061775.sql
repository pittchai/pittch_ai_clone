-- Update the set_subscription_limits function to set 20 AI credits for trial instead of 50
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Set limits based on plan
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 500;
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = true THEN
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 20;
  ELSE
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD.plan IS DISTINCT FROM NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Update existing trial subscriptions to have 20 AI credits limit
UPDATE subscriptions 
SET ai_credits_limit = 20 
WHERE plan = 'free' AND is_trial = true;