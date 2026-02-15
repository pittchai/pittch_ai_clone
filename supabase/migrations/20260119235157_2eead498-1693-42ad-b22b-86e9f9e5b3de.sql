-- Add user_type column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS user_type TEXT DEFAULT 'standard';

-- Create creator_portfolios table
CREATE TABLE IF NOT EXISTS public.creator_portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  
  -- Profile Info
  display_name TEXT,
  tagline TEXT DEFAULT 'Content Creator',
  bio TEXT,
  avatar_url TEXT,
  location TEXT,
  
  -- Social Stats
  instagram_handle TEXT,
  instagram_followers INTEGER,
  tiktok_handle TEXT,
  tiktok_followers INTEGER,
  youtube_handle TEXT,
  youtube_subscribers INTEGER,
  engagement_rate DECIMAL(5,2),
  
  -- Template & Style
  template TEXT DEFAULT 'blush',
  primary_color TEXT DEFAULT '#F9A8D4',
  accent_color TEXT DEFAULT '#EC4899',
  heading_font TEXT DEFAULT 'Poppins',
  body_font TEXT DEFAULT 'Inter',
  
  -- Contact
  email TEXT,
  contact_button_text TEXT DEFAULT 'Say Hi!',
  
  -- Publishing
  is_published BOOLEAN DEFAULT false,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  CONSTRAINT unique_user_portfolio UNIQUE(user_id)
);

-- Create portfolio_videos table
CREATE TABLE IF NOT EXISTS public.portfolio_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES creator_portfolios(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  title TEXT,
  views_display TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create portfolio_services table
CREATE TABLE IF NOT EXISTS public.portfolio_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES creator_portfolios(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  platform TEXT,
  price TEXT,
  is_contact_for_price BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create portfolio_brands table
CREATE TABLE IF NOT EXISTS public.portfolio_brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES creator_portfolios(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  logo_url TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.creator_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_brands ENABLE ROW LEVEL SECURITY;

-- RLS Policies for creator_portfolios
CREATE POLICY "Users can view their own portfolio"
  ON public.creator_portfolios FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own portfolio"
  ON public.creator_portfolios FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own portfolio"
  ON public.creator_portfolios FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own portfolio"
  ON public.creator_portfolios FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Anyone can view published portfolios"
  ON public.creator_portfolios FOR SELECT
  USING (is_published = true);

-- RLS Policies for portfolio_videos
CREATE POLICY "Users can manage their portfolio videos"
  ON public.portfolio_videos FOR ALL
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Anyone can view videos of published portfolios"
  ON public.portfolio_videos FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.is_published = true
  ));

-- RLS Policies for portfolio_services
CREATE POLICY "Users can manage their portfolio services"
  ON public.portfolio_services FOR ALL
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Anyone can view services of published portfolios"
  ON public.portfolio_services FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.is_published = true
  ));

-- RLS Policies for portfolio_brands
CREATE POLICY "Users can manage their portfolio brands"
  ON public.portfolio_brands FOR ALL
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Anyone can view brands of published portfolios"
  ON public.portfolio_brands FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.is_published = true
  ));

-- Create updated_at trigger function if not exists
CREATE OR REPLACE FUNCTION public.update_portfolio_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_creator_portfolios_updated_at
  BEFORE UPDATE ON public.creator_portfolios
  FOR EACH ROW
  EXECUTE FUNCTION public.update_portfolio_updated_at();