-- Rename RLS policies on millie_profiles table from 'forq' to 'millie'

-- Drop old policies
DROP POLICY IF EXISTS "Users can create their own forq profile" ON public.millie_profiles;
DROP POLICY IF EXISTS "Users can update their own forq profile" ON public.millie_profiles;
DROP POLICY IF EXISTS "Users can view their own forq profile" ON public.millie_profiles;

-- Create new policies with 'millie' naming
CREATE POLICY "Users can create their own millie profile" 
ON public.millie_profiles 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own millie profile" 
ON public.millie_profiles 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own millie profile" 
ON public.millie_profiles 
FOR SELECT 
USING (auth.uid() = user_id);