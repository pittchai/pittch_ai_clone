-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Admins can upload blog images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update blog images" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete blog images" ON storage.objects;

-- Create new policies that include super_admin, admin, and blogger roles
CREATE POLICY "Blog admins can upload images"
ON storage.objects
FOR INSERT
TO public
WITH CHECK (
  bucket_id = 'blog-images' 
  AND has_any_admin_role(auth.uid())
);

CREATE POLICY "Blog admins can update images"
ON storage.objects
FOR UPDATE
TO public
USING (
  bucket_id = 'blog-images' 
  AND has_any_admin_role(auth.uid())
);

CREATE POLICY "Blog admins can delete images"
ON storage.objects
FOR DELETE
TO public
USING (
  bucket_id = 'blog-images' 
  AND has_any_admin_role(auth.uid())
);