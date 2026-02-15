-- Create unlocked_emails table for tracking user-unlocked brand emails
CREATE TABLE public.unlocked_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  brand_name TEXT,
  unlocked_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, email)
);

-- Enable RLS
ALTER TABLE public.unlocked_emails ENABLE ROW LEVEL SECURITY;

-- RLS policies - users can only view and insert their own unlocked emails
CREATE POLICY "Users can view their own unlocked emails"
ON public.unlocked_emails
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own unlocked emails"
ON public.unlocked_emails
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- No delete policy - once unlocked, stays unlocked until billing reset

-- Add unlock tracking columns to subscriptions table
ALTER TABLE public.subscriptions
ADD COLUMN unlocks_used INTEGER DEFAULT 0,
ADD COLUMN unlocks_daily_used INTEGER DEFAULT 0,
ADD COLUMN unlocks_daily_reset_at TIMESTAMPTZ DEFAULT now(),
ADD COLUMN unlocks_limit INTEGER DEFAULT 0,
ADD COLUMN unlocks_daily_limit INTEGER DEFAULT 10;

-- Update the set_subscription_limits function to include unlock limits
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Set limits based on plan
  IF NEW.plan = 'growth' THEN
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
    -- Free plan has no limits
    NEW.contacts_limit := 0;
    NEW.emails_limit := 0;
    NEW.emails_daily_limit := 10;
    NEW.ai_credits_limit := 0;
    NEW.unlocks_limit := 10;
    NEW.unlocks_daily_limit := 10;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD.plan IS DISTINCT FROM NEW.plan THEN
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