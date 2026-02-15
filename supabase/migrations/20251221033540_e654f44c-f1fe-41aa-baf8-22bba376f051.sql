-- Drop existing policies on ai_rate_limits
DROP POLICY IF EXISTS "Service role can manage rate limits" ON public.ai_rate_limits;
DROP POLICY IF EXISTS "Users can view their own rate limits" ON public.ai_rate_limits;

-- Create proper restrictive policies
-- Users can only view their own rate limits (PERMISSIVE so it actually works)
CREATE POLICY "Users can view own rate limits only"
ON public.ai_rate_limits
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Block all client-side INSERT/UPDATE/DELETE (only edge functions with service role can modify)
CREATE POLICY "Block client insert on rate limits"
ON public.ai_rate_limits
FOR INSERT
TO authenticated
WITH CHECK (false);

CREATE POLICY "Block client update on rate limits"
ON public.ai_rate_limits
FOR UPDATE
TO authenticated
USING (false);

CREATE POLICY "Block client delete on rate limits"
ON public.ai_rate_limits
FOR DELETE
TO authenticated
USING (false);