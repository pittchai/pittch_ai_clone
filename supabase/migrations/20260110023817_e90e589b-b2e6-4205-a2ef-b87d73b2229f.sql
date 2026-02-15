-- Drop the old restrictive policy that only allows admin role
DROP POLICY IF EXISTS "Admins can update lead pool" ON lead_pool;

-- Create new policy that allows both admin and super_admin to update
CREATE POLICY "Admins and super admins can update lead pool"
ON lead_pool
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'super_admin'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'super_admin'::app_role)
);