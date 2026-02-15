-- Create atomic credit check and reserve function
-- This prevents race conditions where concurrent requests can exceed limits
CREATE OR REPLACE FUNCTION check_and_reserve_ai_credit(
  p_user_id uuid,
  p_amount numeric DEFAULT 1.0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_credits_used numeric;
  v_credits_limit numeric;
  v_remaining numeric;
BEGIN
  -- Lock the row to prevent concurrent updates
  SELECT COALESCE(ai_credits_used, 0), COALESCE(ai_credits_limit, 0)
  INTO v_credits_used, v_credits_limit
  FROM subscriptions
  WHERE user_id = p_user_id
  FOR UPDATE;
  
  -- Handle case where no subscription exists
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'error', 'No subscription found'
    );
  END IF;
  
  v_remaining := GREATEST(0, v_credits_limit - v_credits_used);
  
  IF v_remaining < p_amount THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'remaining', v_remaining,
      'error', 'AI credits exhausted'
    );
  END IF;
  
  -- Reserve the credit immediately (atomic with the check)
  UPDATE subscriptions
  SET ai_credits_used = COALESCE(ai_credits_used, 0) + p_amount
  WHERE user_id = p_user_id;
  
  RETURN jsonb_build_object(
    'allowed', true,
    'remaining', v_remaining - p_amount
  );
END;
$$;