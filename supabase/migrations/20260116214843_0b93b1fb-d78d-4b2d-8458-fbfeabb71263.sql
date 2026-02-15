-- Create brand_enrichments table for Logo.dev data
CREATE TABLE public.brand_enrichments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  domain TEXT,
  description TEXT,
  industry TEXT,
  founded_year INTEGER,
  employee_count TEXT,
  country TEXT,
  headquarters TEXT,
  social_facebook TEXT,
  social_instagram TEXT,
  social_twitter TEXT,
  social_linkedin TEXT,
  social_tiktok TEXT,
  social_youtube TEXT,
  social_pinterest TEXT,
  brand_colors JSONB,
  enriched_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(brand_id)
);

-- Create brand_decision_makers table for multiple contacts per brand
CREATE TABLE public.brand_decision_makers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  title TEXT,
  email TEXT,
  linkedin_url TEXT,
  location TEXT,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.brand_enrichments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_decision_makers ENABLE ROW LEVEL SECURITY;

-- RLS policy for brand_enrichments: Users can view enrichments for brands in their campaigns
CREATE POLICY "Users can view brand enrichments for their campaigns"
  ON public.brand_enrichments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.brands b
      JOIN public.campaigns c ON b.campaign_id = c.id
      WHERE b.id = brand_enrichments.brand_id
      AND c.user_id = auth.uid()
    )
  );

-- RLS policy for brand_decision_makers: Users can view decision makers for their campaign brands
CREATE POLICY "Users can view decision makers for their campaigns"
  ON public.brand_decision_makers
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.brands b
      JOIN public.campaigns c ON b.campaign_id = c.id
      WHERE b.id = brand_decision_makers.brand_id
      AND c.user_id = auth.uid()
    )
  );

-- Migrate existing decision maker data from brands table to brand_decision_makers
INSERT INTO public.brand_decision_makers (brand_id, name, title, email, location, is_primary)
SELECT 
  id as brand_id,
  decision_maker_name as name,
  decision_maker_title as title,
  decision_maker_email as email,
  region as location,
  true as is_primary
FROM public.brands
WHERE decision_maker_name IS NOT NULL AND decision_maker_name != '';

-- Create index for faster lookups
CREATE INDEX idx_brand_enrichments_brand_id ON public.brand_enrichments(brand_id);
CREATE INDEX idx_brand_decision_makers_brand_id ON public.brand_decision_makers(brand_id);