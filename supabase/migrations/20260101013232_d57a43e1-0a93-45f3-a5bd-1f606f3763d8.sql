-- Update handle_new_user function to remove ezeihe@yahoo.com from admin whitelist
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Insert profile with email
  INSERT INTO public.profiles (id, full_name, avatar_url, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.email
  );
  
  -- Check if this user is in the admin whitelist (only comfortnwaobasi@gmail.com)
  IF NEW.email IN ('comfortnwaobasi@gmail.com') THEN
    -- Grant admin role to whitelisted user
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
    
    -- Create Growth plan subscription for admin (bypass paywall)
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
      'growth', 
      false, 
      NULL, 
      'active', 
      'active',
      200,
      200,
      200
    );
  ELSE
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
      'inactive', 
      'pending_subscription',
      0,
      0,
      0
    );
  END IF;
  
  RETURN NEW;
END;
$function$;