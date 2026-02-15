-- Drop the insecure SECURITY DEFINER view
-- We'll only use the RPC functions which are properly secured
DROP VIEW IF EXISTS public.email_provider_connections;