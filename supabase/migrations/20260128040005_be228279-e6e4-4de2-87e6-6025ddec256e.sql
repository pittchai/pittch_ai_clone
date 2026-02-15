-- Allow admin roles to read all profiles for admin operations
CREATE POLICY "Admin roles can view all profiles"
ON public.profiles
FOR SELECT
USING (
  has_role(auth.uid(), 'super_admin'::app_role) 
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- Allow admin roles to view all brand requests  
CREATE POLICY "Admin roles can view brand requests"
ON public.brand_requests
FOR SELECT
USING (
  has_role(auth.uid(), 'super_admin'::app_role) 
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- Allow admin roles to update brand requests (fulfill/reject)
CREATE POLICY "Admin roles can update brand requests"
ON public.brand_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'super_admin'::app_role) 
  OR has_role(auth.uid(), 'admin'::app_role)
);