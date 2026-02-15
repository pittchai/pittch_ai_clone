-- Create site_settings table for single-site configuration
CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text UNIQUE NOT NULL DEFAULT 'pittch.ai',
  site_name text DEFAULT 'Pittch',
  default_robots_index boolean DEFAULT true,
  default_robots_follow boolean DEFAULT true,
  gsc_verification_meta text,
  ga4_measurement_id text,
  custom_head_scripts text,
  custom_body_scripts text,
  default_og_image_url text,
  social_twitter_handle text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Insert default site settings
INSERT INTO public.site_settings (domain, site_name)
VALUES ('pittch.ai', 'Pittch')
ON CONFLICT (domain) DO NOTHING;

-- Enable RLS
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can read/write site settings
CREATE POLICY "Admin roles can view site settings"
  ON public.site_settings FOR SELECT
  USING (has_any_admin_role(auth.uid()));

CREATE POLICY "Admin roles can update site settings"
  ON public.site_settings FOR UPDATE
  USING (has_any_admin_role(auth.uid()));

-- Add missing SEO columns to blog_posts
ALTER TABLE public.blog_posts 
ADD COLUMN IF NOT EXISTS og_title text,
ADD COLUMN IF NOT EXISTS og_description text,
ADD COLUMN IF NOT EXISTS twitter_card text DEFAULT 'summary_large_image',
ADD COLUMN IF NOT EXISTS schema_type text DEFAULT 'BlogPosting',
ADD COLUMN IF NOT EXISTS secondary_keywords text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS robots_index boolean,
ADD COLUMN IF NOT EXISTS robots_follow boolean;

-- Add is_indexable to blog_categories if not exists
ALTER TABLE public.blog_categories
ADD COLUMN IF NOT EXISTS is_indexable boolean DEFAULT true;

-- Add is_indexable to blog_tags if not exists  
ALTER TABLE public.blog_tags
ADD COLUMN IF NOT EXISTS is_indexable boolean DEFAULT false;

-- Create trigger to update site_settings.updated_at
CREATE OR REPLACE FUNCTION public.update_site_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS update_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER update_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_site_settings_updated_at();