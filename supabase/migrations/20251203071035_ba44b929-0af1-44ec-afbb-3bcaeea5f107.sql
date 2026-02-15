-- Make storage buckets private
UPDATE storage.buckets SET public = false WHERE id = 'pitch-pdfs';
UPDATE storage.buckets SET public = false WHERE id = 'content-uploads';

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload pitch PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access to pitch PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to upload content" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access to content uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload to own folder in pitch-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own files in pitch-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own files in pitch-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own files in pitch-pdfs" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload to own folder in content-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own files in content-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own files in content-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own files in content-uploads" ON storage.objects;

-- Create RLS policies for pitch-pdfs bucket
-- Users can only upload to their own folder
CREATE POLICY "Users can upload to own folder in pitch-pdfs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'pitch-pdfs' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can only read their own files
CREATE POLICY "Users can read own files in pitch-pdfs"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'pitch-pdfs' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can update their own files
CREATE POLICY "Users can update own files in pitch-pdfs"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'pitch-pdfs' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can delete their own files
CREATE POLICY "Users can delete own files in pitch-pdfs"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'pitch-pdfs' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Create RLS policies for content-uploads bucket
-- Users can only upload to their own folder
CREATE POLICY "Users can upload to own folder in content-uploads"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'content-uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can only read their own files
CREATE POLICY "Users can read own files in content-uploads"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'content-uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can update their own files
CREATE POLICY "Users can update own files in content-uploads"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'content-uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Users can delete their own files
CREATE POLICY "Users can delete own files in content-uploads"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'content-uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);