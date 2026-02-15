-- Add new columns to profiles table for onboarding data
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS creator_type TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS follower_count TEXT;