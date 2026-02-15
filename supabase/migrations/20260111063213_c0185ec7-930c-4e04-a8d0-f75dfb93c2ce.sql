-- Part 1: Update handle_new_user() trigger to NOT create trial accounts
-- New users are blocked until they pay

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
  -- Create profile for new user
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), profiles.full_name);

  -- Create subscription with BLOCKED access (must pay to access dashboard)
  INSERT INTO public.subscriptions (
    user_id,
    plan,
    is_trial,
    status,
    access_status,
    emails_limit,
    emails_used,
    ai_credits_limit,
    ai_credits_used,
    contacts_limit,
    contacts_used,
    unlocks_limit,
    unlocks_used
  )
  VALUES (
    NEW.id,
    'free',
    false,            -- NO TRIAL
    'active',
    'pending_subscription',  -- BLOCKED until payment
    0,       -- 0 emails
    0,
    0,       -- 0 AI credits
    0,
    0,
    0,
    0,
    0
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- Part 4: Clean up existing trial users - block them until they pay
-- Only block those who never had a Stripe subscription
UPDATE subscriptions 
SET 
  is_trial = false,
  access_status = 'pending_subscription',
  emails_limit = 0,
  ai_credits_limit = 0,
  contacts_limit = 0,
  unlocks_limit = 0
WHERE is_trial = true 
  AND (access_status = 'trial' OR access_status IS NULL)
  AND stripe_subscription_id IS NULL;