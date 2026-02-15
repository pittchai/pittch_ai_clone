-- Update handle_new_user() to create PENDING subscriptions by default
-- Only get-started users will be activated to free plan via StarterOnboarding

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

  -- Create PENDING subscription - no access until plan is assigned
  -- Only get-started users get activated to free plan via StarterOnboarding
  -- Main landing page users remain pending until they subscribe
  INSERT INTO public.subscriptions (
    user_id,
    plan,
    is_trial,
    status,
    access_status,
    emails_limit,
    emails_used,
    emails_daily_limit,
    emails_daily_used,
    ai_credits_limit,
    ai_credits_used,
    contacts_limit,
    contacts_used,
    unlocks_limit,
    unlocks_used,
    unlocks_daily_limit,
    unlocks_daily_used
  )
  VALUES (
    NEW.id,
    'pending',
    false,
    'pending',
    'pending_subscription',
    0,
    0,
    0,
    0,
    0,
    0,
    0,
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