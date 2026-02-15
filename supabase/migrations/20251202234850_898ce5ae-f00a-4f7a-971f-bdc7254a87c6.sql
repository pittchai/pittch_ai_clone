-- Create a storage bucket for user content uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'content-uploads', 
  'content-uploads', 
  true, 
  52428800, -- 50MB limit
  ARRAY['video/mp4', 'video/quicktime', 'video/webm', 'video/mov', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own content
CREATE POLICY "Users can upload their own content files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'content-uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow public read access to content files
CREATE POLICY "Content files are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'content-uploads');

-- Allow users to delete their own content files
CREATE POLICY "Users can delete their own content files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'content-uploads'
  AND auth.uid()::text = (storage.foldername(name))[1]
);