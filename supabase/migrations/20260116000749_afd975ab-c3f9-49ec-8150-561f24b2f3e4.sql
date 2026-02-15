-- Add email signature columns to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_signature text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS use_custom_signature boolean DEFAULT false;