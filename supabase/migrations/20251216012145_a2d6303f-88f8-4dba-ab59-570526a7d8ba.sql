-- Add AI credits columns to subscriptions table
ALTER TABLE subscriptions 
ADD COLUMN IF NOT EXISTS ai_credits_used integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS ai_credits_limit integer DEFAULT 0;

-- Update existing subscriptions based on plan
UPDATE subscriptions SET ai_credits_limit = 200 WHERE plan = 'growth';
UPDATE subscriptions SET ai_credits_limit = 500 WHERE plan = 'pro';
UPDATE subscriptions SET ai_credits_limit = 0 WHERE plan = 'free';

-- Create rate limits table for bot protection
CREATE TABLE IF NOT EXISTS ai_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_timestamps timestamptz[] DEFAULT '{}',
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE ai_rate_limits ENABLE ROW LEVEL SECURITY;

-- Create policy for service role access (edge functions use service role)
CREATE POLICY "Service role can manage rate limits" 
  ON ai_rate_limits FOR ALL 
  USING (true)
  WITH CHECK (true);

-- Update the set_subscription_limits trigger to include AI credits
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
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
    NEW.ai_credits_limit := 50;
  ELSE 
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD IS NULL OR OLD.plan != NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
  END IF;
  
  RETURN NEW;
END;
$function$;