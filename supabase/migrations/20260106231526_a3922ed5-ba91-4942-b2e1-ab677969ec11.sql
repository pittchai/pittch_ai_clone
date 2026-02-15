-- Create helper function to check for any admin-level role
CREATE OR REPLACE FUNCTION public.has_any_admin_role(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
    AND role IN ('super_admin', 'admin', 'blogger')
  )
$$;

-- Create function to get user's admin role
CREATE OR REPLACE FUNCTION public.get_admin_role(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text FROM public.user_roles
  WHERE user_id = _user_id
  AND role IN ('super_admin', 'admin', 'blogger')
  LIMIT 1
$$;

-- Assign super_admin role to misskynene@gmail.com
-- First remove any existing admin role, then add super_admin
DELETE FROM public.user_roles 
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'misskynene@gmail.com')
AND role = 'admin';

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'super_admin'::app_role 
FROM auth.users 
WHERE email = 'misskynene@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- Update RLS policies for user_roles to allow super_admin to manage roles
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Super admins can manage all roles" ON public.user_roles;

CREATE POLICY "Super admins can manage all roles"
ON public.user_roles
FOR ALL
USING (has_role(auth.uid(), 'super_admin'));

-- Update lead_pool policies for role-based access
DROP POLICY IF EXISTS "Authenticated users can delete from lead pool" ON public.lead_pool;
DROP POLICY IF EXISTS "Authenticated users can insert into lead pool" ON public.lead_pool;

CREATE POLICY "Super admins can delete from lead pool"
ON public.lead_pool
FOR DELETE
USING (has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Super admins can insert into lead pool"
ON public.lead_pool
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'super_admin'));

-- Update blog policies to allow blogger role
DROP POLICY IF EXISTS "Admins can insert posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Admins can update posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Admins can delete posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Anyone can view published posts" ON public.blog_posts;

CREATE POLICY "Admin roles can insert posts"
ON public.blog_posts
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Admin roles can update posts"
ON public.blog_posts
FOR UPDATE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Admin roles can delete posts"
ON public.blog_posts
FOR DELETE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Anyone can view published posts or admin roles can view all"
ON public.blog_posts
FOR SELECT
USING (
  status = 'published' OR 
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

-- Update blog_categories policies
DROP POLICY IF EXISTS "Admins can insert categories" ON public.blog_categories;
DROP POLICY IF EXISTS "Admins can update categories" ON public.blog_categories;
DROP POLICY IF EXISTS "Admins can delete categories" ON public.blog_categories;

CREATE POLICY "Admin roles can insert categories"
ON public.blog_categories
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Admin roles can update categories"
ON public.blog_categories
FOR UPDATE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Admin roles can delete categories"
ON public.blog_categories
FOR DELETE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

-- Update blog_post_categories policies
DROP POLICY IF EXISTS "Admins can manage post categories" ON public.blog_post_categories;

CREATE POLICY "Admin roles can manage post categories"
ON public.blog_post_categories
FOR ALL
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

-- Update blog_comments policies
DROP POLICY IF EXISTS "Admins can delete comments" ON public.blog_comments;
DROP POLICY IF EXISTS "Admins can update comments" ON public.blog_comments;
DROP POLICY IF EXISTS "Anyone can view approved comments" ON public.blog_comments;

CREATE POLICY "Admin roles can delete comments"
ON public.blog_comments
FOR DELETE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Admin roles can update comments"
ON public.blog_comments
FOR UPDATE
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

CREATE POLICY "Anyone can view approved comments or admin roles can view all"
ON public.blog_comments
FOR SELECT
USING (
  is_approved = true OR 
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'blogger')
);

-- Update admin_actions policies for audit logs
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_actions;
DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.admin_actions;

CREATE POLICY "Admin roles can view audit logs"
ON public.admin_actions
FOR SELECT
USING (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admin roles can insert audit logs"
ON public.admin_actions
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'super_admin') OR 
  has_role(auth.uid(), 'admin')
);