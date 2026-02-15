-- Drop and recreate the has_email_provider function to include needs_reauth
DROP FUNCTION IF EXISTS public.has_email_provider(uuid, text);

CREATE FUNCTION public.has_email_provider(p_user_id uuid, p_provider text)
 RETURNS TABLE(is_connected boolean, email_address text, needs_reauth boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    SELECT 
        CASE WHEN ep.id IS NOT NULL THEN true ELSE false END as is_connected,
        ep.email_address,
        COALESCE(ep.needs_reauth, false) as needs_reauth
    FROM public.email_providers ep
    WHERE ep.user_id = p_user_id 
    AND ep.provider = p_provider
    LIMIT 1
$function$;