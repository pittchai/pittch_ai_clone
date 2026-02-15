-- Update handle_new_user trigger to give immediate trial access
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Create subscription with FREE TRIAL access (no payment required)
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
    true,
    'active',
    'trial',  -- Changed from 'pending_subscription' to 'trial'
    10,       -- 10 emails total (final, no reset)
    0,
    5,        -- 5 AI credits total (final, no reset)
    0,
    10,
    0,
    10,
    0
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Update set_subscription_limits to handle free trial correctly
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Free trial users get fixed limits (10 emails, 5 AI credits) - these never reset
  IF NEW.is_trial = TRUE AND NEW.plan = 'free' THEN
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 5;
    NEW.contacts_limit := 10;
    NEW.unlocks_limit := 10;
    -- Note: usage counters are NOT reset for free trials
    RETURN NEW;
  END IF;

  -- When transitioning FROM trial TO paid plan, reset usage counters
  IF OLD.is_trial = TRUE AND NEW.is_trial = FALSE THEN
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
    NEW.contacts_used := 0;
    NEW.unlocks_used := 0;
  END IF;

  -- Set limits based on plan for paid users
  IF NEW.plan = 'growth' THEN
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
    NEW.contacts_limit := 200;
    NEW.unlocks_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
    NEW.contacts_limit := 500;
    NEW.unlocks_limit := 500;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = FALSE THEN
    -- Free plan (not trial) - minimal limits
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
    NEW.contacts_limit := 0;
    NEW.unlocks_limit := 0;
  END IF;

  RETURN NEW;
END;
$$;