-- Create lead_pool table for pre-loaded verified leads
CREATE TABLE public.lead_pool (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  website TEXT,
  category TEXT NOT NULL,
  decision_maker_name TEXT,
  decision_maker_title TEXT,
  decision_maker_email TEXT,
  region TEXT DEFAULT 'Global',
  source TEXT DEFAULT 'csv_import',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for efficient querying
CREATE INDEX idx_lead_pool_category ON public.lead_pool(category);
CREATE INDEX idx_lead_pool_region ON public.lead_pool(region);
CREATE INDEX idx_lead_pool_category_region ON public.lead_pool(category, region);

-- No RLS needed - this is system data accessible to all authenticated users for reading
ALTER TABLE public.lead_pool ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read from lead pool
CREATE POLICY "Authenticated users can read lead pool"
ON public.lead_pool
FOR SELECT
USING (auth.uid() IS NOT NULL);