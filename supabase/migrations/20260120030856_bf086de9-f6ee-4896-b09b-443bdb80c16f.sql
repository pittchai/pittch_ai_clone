-- Add columns for uploaded video files
ALTER TABLE portfolio_videos ADD COLUMN IF NOT EXISTS video_file_url TEXT;
ALTER TABLE portfolio_videos ADD COLUMN IF NOT EXISTS is_uploaded BOOLEAN DEFAULT false;

-- Create storage bucket for portfolio videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('portfolio-videos', 'portfolio-videos', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policy: Users can upload to their own folder
CREATE POLICY "Users can upload portfolio videos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'portfolio-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- RLS policy: Users can update their own videos
CREATE POLICY "Users can update portfolio videos"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'portfolio-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- RLS policy: Users can delete their own videos
CREATE POLICY "Users can delete portfolio videos"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'portfolio-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- RLS policy: Public can view all portfolio videos
CREATE POLICY "Public can view portfolio videos"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'portfolio-videos');