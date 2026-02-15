-- Update handle_new_user function to remove trial-related defaults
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
  
  -- Check if this user is in the admin whitelist
  IF NEW.email IN ('ezeihe@yahoo.com', 'comfortnwaobasi@gmail.com') THEN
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

-- Update set_subscription_limits trigger to remove trial-related logic
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Set limits based on plan
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 500;
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
  ELSE
    -- Free plan has no limits
    NEW.contacts_limit := 0;
    NEW.emails_limit := 0;
    NEW.ai_credits_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD.plan IS DISTINCT FROM NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update subscriptions table defaults to remove trial defaults
ALTER TABLE public.subscriptions 
  ALTER COLUMN is_trial SET DEFAULT false,
  ALTER COLUMN trial_ends_at DROP DEFAULT,
  ALTER COLUMN status SET DEFAULT 'inactive';