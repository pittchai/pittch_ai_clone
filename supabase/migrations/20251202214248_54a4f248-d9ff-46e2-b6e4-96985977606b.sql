-- Create function to automatically set subscription limits based on plan
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 50;
    NEW.emails_limit := 50;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
  ELSE -- free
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger to set limits on subscription insert or update
DROP TRIGGER IF EXISTS set_subscription_limits_trigger ON public.subscriptions;
CREATE TRIGGER set_subscription_limits_trigger
  BEFORE INSERT OR UPDATE ON public.subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_subscription_limits();