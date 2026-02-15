-- Fix OAuth token exposure by restricting RLS policies
-- Tokens should only be accessible via service_role (Edge Functions)

-- Step 1: Drop existing RLS policies that expose tokens
DROP POLICY IF EXISTS "Users can view their own email providers" ON public.email_providers;
DROP POLICY IF EXISTS "Users can insert their own email providers" ON public.email_providers;
DROP POLICY IF EXISTS "Users can update their own email providers" ON public.email_providers;
DROP POLICY IF EXISTS "Users can delete their own email providers" ON public.email_providers;

-- Step 2: Create a secure view that only exposes non-sensitive fields
-- This view will be used by the frontend to check connection status
CREATE OR REPLACE VIEW public.email_provider_connections AS
SELECT 
    id,
    user_id,
    provider,
    email_address,
    created_at,
    updated_at
FROM public.email_providers;

-- Step 3: Enable RLS on the view is not possible, so we use a security definer function
-- Create a function to safely get user's email provider connections
CREATE OR REPLACE FUNCTION public.get_user_email_providers(p_user_id uuid)
RETURNS TABLE (
    id uuid,
    provider text,
    email_address text,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT 
        ep.id,
        ep.provider,
        ep.email_address,
        ep.created_at,
        ep.updated_at
    FROM public.email_providers ep
    WHERE ep.user_id = p_user_id
$$;

-- Step 4: Create a function to check if user has a specific provider connected
CREATE OR REPLACE FUNCTION public.has_email_provider(p_user_id uuid, p_provider text)
RETURNS TABLE (
    is_connected boolean,
    email_address text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT 
        CASE WHEN ep.id IS NOT NULL THEN true ELSE false END as is_connected,
        ep.email_address
    FROM public.email_providers ep
    WHERE ep.user_id = p_user_id 
    AND ep.provider = p_provider
    LIMIT 1
$$;

-- Step 5: Create minimal RLS policy - only allow DELETE for disconnect functionality
-- All other operations (INSERT, UPDATE, SELECT of tokens) go through Edge Functions with service_role
CREATE POLICY "Users can delete their own email providers"
ON public.email_providers
FOR DELETE
USING (auth.uid() = user_id);

-- No SELECT, INSERT, or UPDATE policies - these operations must use service_role via Edge Functions
-- This ensures tokens are NEVER exposed to the client