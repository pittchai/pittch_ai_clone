-- Add signup_source column to profiles table to track entry point
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS signup_source text DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.signup_source IS 'Tracks how the user signed up: "get_started" for /get-started flow, NULL for standard signup';