-- Add unique constraint to prevent duplicate slugs
ALTER TABLE public.creator_portfolios 
ADD CONSTRAINT creator_portfolios_slug_unique UNIQUE (slug);

-- Create index for faster slug lookups (if not exists)
CREATE INDEX IF NOT EXISTS idx_creator_portfolios_slug 
ON public.creator_portfolios(slug);