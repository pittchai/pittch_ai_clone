-- Add UTM tracking columns to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS utm_source text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS utm_medium text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS utm_campaign text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS utm_content text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS utm_term text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referrer_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS landing_page text;

-- Add index for common query patterns
CREATE INDEX IF NOT EXISTS idx_profiles_utm_source ON public.profiles(utm_source);
CREATE INDEX IF NOT EXISTS idx_profiles_utm_campaign ON public.profiles(utm_campaign);