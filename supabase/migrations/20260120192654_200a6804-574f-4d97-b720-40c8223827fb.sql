-- Add RLS policies for pending_subscriptions table
-- Only admins should be able to read this sensitive payment data
-- All modifications should happen via edge functions (service role)

-- Policy: Allow admins to view pending subscriptions (for admin dashboard)
CREATE POLICY "Admin roles can view pending subscriptions"
ON public.pending_subscriptions
FOR SELECT
USING (
  public.has_role(auth.uid(), 'super_admin'::app_role) 
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

-- Block all client-side INSERT (only edge functions with service role should insert)
CREATE POLICY "Block client insert on pending subscriptions"
ON public.pending_subscriptions
FOR INSERT
WITH CHECK (false);

-- Block all client-side UPDATE (only edge functions with service role should update)
CREATE POLICY "Block client update on pending subscriptions"
ON public.pending_subscriptions
FOR UPDATE
USING (false);

-- Block all client-side DELETE
CREATE POLICY "Block client delete on pending subscriptions"
ON public.pending_subscriptions
FOR DELETE
USING (false);