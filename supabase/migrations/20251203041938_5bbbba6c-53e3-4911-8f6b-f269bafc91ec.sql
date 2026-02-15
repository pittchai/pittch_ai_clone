-- Add custom PDF support to pitch_documents
ALTER TABLE public.pitch_documents 
ADD COLUMN custom_pdf_url text,
ADD COLUMN use_custom_pdf boolean DEFAULT false;

-- Add engagement metrics support to campaigns
ALTER TABLE public.campaigns 
ADD COLUMN include_engagement_metrics boolean DEFAULT false,
ADD COLUMN engagement_metrics jsonb DEFAULT '{}'::jsonb;