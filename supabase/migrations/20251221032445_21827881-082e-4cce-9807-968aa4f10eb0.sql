-- Block all client access to email_verifications table
-- Edge functions use service role which bypasses RLS
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

-- Create restrictive policy that blocks all client access
CREATE POLICY "Block all client access"
ON public.email_verifications
FOR ALL
USING (false)
WITH CHECK (false);