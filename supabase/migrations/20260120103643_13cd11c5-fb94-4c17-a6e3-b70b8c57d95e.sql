-- Drop the existing permissive INSERT policy
DROP POLICY IF EXISTS "Users can insert their own unlocked emails" ON unlocked_emails;

-- Create a new policy that requires active subscription
CREATE POLICY "Users with active subscription can insert unlocked emails"
ON unlocked_emails FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() 
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);