-- Add daily email limit tracking columns to subscriptions table
ALTER TABLE public.subscriptions 
ADD COLUMN IF NOT EXISTS emails_daily_used integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS emails_daily_limit integer DEFAULT 50,
ADD COLUMN IF NOT EXISTS emails_daily_reset_at timestamp with time zone DEFAULT now();

-- Update existing subscriptions with proper daily limits based on plan
UPDATE public.subscriptions 
SET 
  emails_daily_limit = CASE 
    WHEN plan = 'pro' THEN 100
    WHEN plan = 'growth' THEN 50
    ELSE 10
  END,
  emails_daily_used = 0,
  emails_daily_reset_at = now()
WHERE emails_daily_limit IS NULL OR emails_daily_reset_at IS NULL;

-- Update the set_subscription_limits trigger function to include daily limits
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Set limits based on plan
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
    NEW.emails_daily_limit := 50;
    NEW.ai_credits_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 500;
    NEW.emails_limit := 500;
    NEW.emails_daily_limit := 100;
    NEW.ai_credits_limit := 500;
  ELSE
    -- Free plan has no limits
    NEW.contacts_limit := 0;
    NEW.emails_limit := 0;
    NEW.emails_daily_limit := 10;
    NEW.ai_credits_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD.plan IS DISTINCT FROM NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.emails_daily_used := 0;
    NEW.emails_daily_reset_at := now();
    NEW.ai_credits_used := 0;
  END IF;
  
  RETURN NEW;
END;
$function$;