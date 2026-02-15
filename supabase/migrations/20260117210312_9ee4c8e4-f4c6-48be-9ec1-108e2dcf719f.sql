-- Create lead_enrichments table (centralized enrichment for lead_pool)
CREATE TABLE public.lead_enrichments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL UNIQUE REFERENCES lead_pool(id) ON DELETE CASCADE,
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
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for fast lookups
CREATE INDEX idx_lead_enrichments_lead_id ON lead_enrichments(lead_id);
CREATE INDEX idx_lead_enrichments_enriched_at ON lead_enrichments(enriched_at);

-- Enable RLS
ALTER TABLE lead_enrichments ENABLE ROW LEVEL SECURITY;

-- Admin can manage lead enrichments (for batch processing)
CREATE POLICY "Admin can manage lead enrichments"
  ON lead_enrichments FOR ALL
  USING (
    has_role(auth.uid(), 'super_admin'::app_role) OR 
    has_role(auth.uid(), 'admin'::app_role)
  );

-- Users can read lead enrichments (for brand detail lookups)
CREATE POLICY "Users can read lead enrichments"
  ON lead_enrichments FOR SELECT
  USING (auth.uid() IS NOT NULL);