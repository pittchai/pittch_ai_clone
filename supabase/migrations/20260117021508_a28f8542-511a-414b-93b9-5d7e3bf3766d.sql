-- Make the content-uploads bucket public so signature images can be accessed in emails
UPDATE storage.buckets 
SET public = true 
WHERE id = 'content-uploads';

-- Add RLS policy for public read access to content-uploads
CREATE POLICY "Public Access for content-uploads"
ON storage.objects FOR SELECT
USING (bucket_id = 'content-uploads');