-- Add website column to portfolio_brands table for Logo.dev integration
ALTER TABLE public.portfolio_brands 
ADD COLUMN IF NOT EXISTS website TEXT;