-- Update the default trial period to 3 days for new subscriptions
ALTER TABLE public.subscriptions 
ALTER COLUMN trial_ends_at SET DEFAULT (now() + INTERVAL '3 days');

-- Update the handle_new_user function to use 3-day trial
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  
  -- New users start on free plan (not trial)
  INSERT INTO public.subscriptions (user_id, plan, is_trial, trial_ends_at, status)
  VALUES (NEW.id, 'free', false, NULL, 'active');
  
  RETURN NEW;
END;
$$;