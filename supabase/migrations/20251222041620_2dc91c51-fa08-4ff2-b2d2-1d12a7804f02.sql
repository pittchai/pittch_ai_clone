-- Add new columns for hard paywall access control
ALTER TABLE public.subscriptions 
ADD COLUMN IF NOT EXISTS access_status TEXT DEFAULT 'pending_subscription',
ADD COLUMN IF NOT EXISTS trial_end TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS stripe_price_id TEXT,
ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN DEFAULT false;

-- Update handle_new_user to set access_status for new users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  
  -- New users start on free plan with pending_subscription status (hard paywall)
  INSERT INTO public.subscriptions (
    user_id, 
    plan, 
    is_trial, 
    trial_ends_at, 
    status, 
    access_status,
    contacts_limit,
    emails_limit,
    ai_credits_limit
  )
  VALUES (
    NEW.id, 
    'free', 
    false, 
    NULL, 
    'active', 
    'pending_subscription',
    0,
    0,
    0
  );
  
  RETURN NEW;
END;
$$;