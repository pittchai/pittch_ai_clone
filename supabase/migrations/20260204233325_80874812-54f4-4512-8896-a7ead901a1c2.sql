-- Create RPC function to get unread reply IDs efficiently
CREATE OR REPLACE FUNCTION get_user_reply_ids(p_user_id UUID)
RETURNS TABLE (
  reply_id UUID
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT id as reply_id
  FROM public.email_replies
  WHERE user_id = p_user_id
  ORDER BY created_at DESC;
$$;