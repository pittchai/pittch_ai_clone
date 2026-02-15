-- Drop existing INSERT policies for brands and campaigns
DROP POLICY IF EXISTS "Users can insert their own brands" ON brands;
DROP POLICY IF EXISTS "Users can insert their own campaigns" ON campaigns;

-- Create new policies that require active subscription
CREATE POLICY "Active users can insert brands" ON brands 
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);

CREATE POLICY "Active users can insert campaigns" ON campaigns
FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);

-- Also restrict UPDATE operations for non-active users on sensitive tables
DROP POLICY IF EXISTS "Users can update their own brands" ON brands;
CREATE POLICY "Active users can update their own brands" ON brands
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM campaigns c 
    WHERE c.id = brands.campaign_id 
    AND c.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);

DROP POLICY IF EXISTS "Users can update their own campaigns" ON campaigns;
CREATE POLICY "Active users can update their own campaigns" ON campaigns
FOR UPDATE TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);

-- Restrict DELETE operations as well
DROP POLICY IF EXISTS "Users can delete their own brands" ON brands;
CREATE POLICY "Active users can delete their own brands" ON brands
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM campaigns c 
    WHERE c.id = brands.campaign_id 
    AND c.user_id = auth.uid()
  )
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);

DROP POLICY IF EXISTS "Users can delete their own campaigns" ON campaigns;
CREATE POLICY "Active users can delete their own campaigns" ON campaigns
FOR DELETE TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM subscriptions s 
    WHERE s.user_id = auth.uid() 
    AND s.access_status = 'active'
  )
);