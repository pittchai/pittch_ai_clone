-- Add new fields to campaigns table
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS selected_categories TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS deal_min_value DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS deal_max_value DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS content_types TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS email_subject TEXT,
ADD COLUMN IF NOT EXISTS email_body TEXT;

-- Create pricing configuration table
CREATE TABLE IF NOT EXISTS public.campaign_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  rate DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.campaign_pricing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view pricing from their campaigns"
  ON public.campaign_pricing FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns
      WHERE campaigns.id = campaign_pricing.campaign_id
      AND campaigns.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create pricing for their campaigns"
  ON public.campaign_pricing FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campaigns
      WHERE campaigns.id = campaign_pricing.campaign_id
      AND campaigns.user_id = auth.uid()
    )
  );