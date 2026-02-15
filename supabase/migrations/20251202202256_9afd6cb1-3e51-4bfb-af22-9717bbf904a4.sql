-- Create storage bucket for pitch PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('pitch-pdfs', 'pitch-pdfs', true);

-- Allow authenticated users to upload PDFs
CREATE POLICY "Users can upload their own pitch PDFs"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'pitch-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow public read access to pitch PDFs
CREATE POLICY "Pitch PDFs are publicly accessible"
ON storage.objects
FOR SELECT
USING (bucket_id = 'pitch-pdfs');

-- Allow users to update/delete their own PDFs
CREATE POLICY "Users can update their own pitch PDFs"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'pitch-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own pitch PDFs"
ON storage.objects
FOR DELETE
USING (bucket_id = 'pitch-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);