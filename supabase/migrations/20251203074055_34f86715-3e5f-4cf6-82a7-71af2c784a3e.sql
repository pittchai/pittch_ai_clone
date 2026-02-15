-- Update handle_new_user function to start users on free plan (not trial)
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;