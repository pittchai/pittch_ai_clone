-- Add onboarding fields to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ugc_experience_level TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ugc_revenue_goal TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ugc_blocker TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ugc_pitch_method TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 0;