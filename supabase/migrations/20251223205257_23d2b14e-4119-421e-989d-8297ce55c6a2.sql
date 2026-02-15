-- Change column types to support fractional credits
ALTER TABLE subscriptions 
  ALTER COLUMN ai_credits_used TYPE numeric USING ai_credits_used::numeric,
  ALTER COLUMN ai_credits_limit TYPE numeric USING ai_credits_limit::numeric;

-- Update the increment function to accept an amount parameter
CREATE OR REPLACE FUNCTION public.increment_ai_credits(p_user_id uuid, p_amount numeric DEFAULT 1.0)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE subscriptions
  SET ai_credits_used = COALESCE(ai_credits_used, 0) + p_amount
  WHERE user_id = p_user_id;
END;
$$;