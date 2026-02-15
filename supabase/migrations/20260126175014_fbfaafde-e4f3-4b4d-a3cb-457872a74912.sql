-- Add onboarding checklist tracking to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS 
  onboarding_checklist jsonb DEFAULT '{"browse_brands": false, "create_campaign": false, "create_portfolio": false, "try_ai_tool": false}'::jsonb;

-- Update handle_new_user to create free subscription with 10 AI credits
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

  -- Create FREE subscription with 10 AI credits and active dashboard access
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
    'free',
    false,
    'active',
    'active',  -- Free users have dashboard access
    0,         -- Can draft, not send
    0,
    0,
    0,
    10,        -- 10 AI credits
    0,
    0,         -- Can browse, not unlock
    0,
    0,         -- Can view blurred, not unlock
    0,
    0,
    0
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;