-- Drop the existing SELECT policy with redundant check
DROP POLICY IF EXISTS "Users can view their own email providers" ON public.email_providers;

-- Recreate with cleaner expression (matches other tables' pattern)
CREATE POLICY "Users can view their own email providers" 
ON public.email_providers 
FOR SELECT 
USING (auth.uid() = user_id);