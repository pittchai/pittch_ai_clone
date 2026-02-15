-- Add UPDATE policy for lead_pool to allow admin updates via service role
-- (The edge function uses service role key which bypasses RLS, but let's also allow authenticated users to update)
CREATE POLICY "Admins can update lead pool" 
ON public.lead_pool 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_roles.user_id = auth.uid() 
    AND user_roles.role = 'admin'
  )
);