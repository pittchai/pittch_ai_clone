-- Add new columns to brands table for AI personalization
ALTER TABLE public.brands ADD COLUMN IF NOT EXISTS products text;
ALTER TABLE public.brands ADD COLUMN IF NOT EXISTS ai_content_idea text;
ALTER TABLE public.brands ADD COLUMN IF NOT EXISTS ai_personalized_hook text;