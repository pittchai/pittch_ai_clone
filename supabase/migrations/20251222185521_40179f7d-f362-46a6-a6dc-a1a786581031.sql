-- Update handle_new_user to auto-grant Growth plan to invited admins
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  pending_invite_id uuid;
BEGIN
  -- Insert profile with email
  INSERT INTO public.profiles (id, full_name, avatar_url, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.email
  );
  
  -- Check if this user was invited as admin
  SELECT id INTO pending_invite_id
  FROM public.admin_invites
  WHERE email = NEW.email
    AND status = 'pending'
    AND expires_at > now();
  
  IF pending_invite_id IS NOT NULL THEN
    -- Grant admin role to invited user
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
    
    -- Mark invite as accepted
    UPDATE public.admin_invites
    SET status = 'accepted', accepted_at = now()
    WHERE id = pending_invite_id;
    
    -- Create Growth plan subscription for invited admin (bypass paywall)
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
      'active', 
      'pending_subscription',
      0,
      0,
      0
    );
  END IF;
  
  RETURN NEW;
END;
$$;