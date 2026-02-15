-- Add creator contact details and payment links to invoices table
ALTER TABLE public.invoices 
ADD COLUMN IF NOT EXISTS creator_email text,
ADD COLUMN IF NOT EXISTS creator_phone text,
ADD COLUMN IF NOT EXISTS creator_address text,
ADD COLUMN IF NOT EXISTS payment_links jsonb DEFAULT '{}'::jsonb;