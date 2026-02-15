-- Add engagement metrics columns to profiles table
ALTER TABLE public.profiles
ADD COLUMN total_views integer DEFAULT 0,
ADD COLUMN avg_engagement_rate numeric DEFAULT 0,
ADD COLUMN brands_worked_with integer DEFAULT 0,
ADD COLUMN content_pieces integer DEFAULT 0;