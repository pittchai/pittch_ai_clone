-- Add logo_url column to brands table
ALTER TABLE public.brands ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Add logo_url column to lead_pool table
ALTER TABLE public.lead_pool ADD COLUMN IF NOT EXISTS logo_url TEXT;