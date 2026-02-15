-- Add RLS policies to allow admins to view and update all subscriptions
-- This fixes the issue where admins cannot update other users' subscriptions

-- Policy: Allow admins to view all subscriptions (for admin dashboard)
CREATE POLICY "Admins can view all subscriptions"
ON public.subscriptions
FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::app_role) 
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Policy: Allow admins to update any subscription
CREATE POLICY "Admins can update all subscriptions"
ON public.subscriptions
FOR UPDATE
USING (
  public.has_role(auth.uid(), 'super_admin'::app_role) 
  OR public.has_role(auth.uid(), 'admin'::app_role)
);