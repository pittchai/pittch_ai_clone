-- Add email and last_sign_in_at columns to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS last_sign_in_at timestamp with time zone;

-- Create admin_invites table for invite-only admin access
CREATE TABLE public.admin_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
  created_at timestamp with time zone DEFAULT now(),
  expires_at timestamp with time zone DEFAULT (now() + interval '7 days'),
  accepted_at timestamp with time zone
);

-- Enable RLS on admin_invites
ALTER TABLE public.admin_invites ENABLE ROW LEVEL SECURITY;

-- Only admins can view invites
CREATE POLICY "Admins can view all invites"
ON public.admin_invites
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can create invites
CREATE POLICY "Admins can create invites"
ON public.admin_invites
FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Only admins can update invites
CREATE POLICY "Admins can update invites"
ON public.admin_invites
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can delete invites
CREATE POLICY "Admins can delete invites"
ON public.admin_invites
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- Update handle_new_user function to include email and check for admin invites
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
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
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create function to update last_sign_in_at (can be called from edge function)
CREATE OR REPLACE FUNCTION public.update_last_sign_in(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET last_sign_in_at = now()
  WHERE id = p_user_id;
END;
$$;