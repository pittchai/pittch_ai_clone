-- Create function to atomically increment AI credits
CREATE OR REPLACE FUNCTION public.increment_ai_credits(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE subscriptions
  SET ai_credits_used = COALESCE(ai_credits_used, 0) + 1
  WHERE user_id = p_user_id;
END;
$function$;