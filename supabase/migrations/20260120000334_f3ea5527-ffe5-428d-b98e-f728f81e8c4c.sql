-- Create storage bucket for portfolio avatars
INSERT INTO storage.buckets (id, name, public) 
VALUES ('portfolio-avatars', 'portfolio-avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Policy: Users can upload to their own folder
CREATE POLICY "Users can upload portfolio avatars"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'portfolio-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Policy: Users can update their own avatars
CREATE POLICY "Users can update portfolio avatars"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'portfolio-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Policy: Users can delete their own avatars
CREATE POLICY "Users can delete portfolio avatars"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'portfolio-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Policy: Anyone can view portfolio avatars (public bucket)
CREATE POLICY "Anyone can view portfolio avatars"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'portfolio-avatars');