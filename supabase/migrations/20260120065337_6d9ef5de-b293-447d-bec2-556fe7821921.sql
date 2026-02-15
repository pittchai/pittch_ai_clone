-- Add header_bio column for short hero section intro
ALTER TABLE public.creator_portfolios 
ADD COLUMN header_bio TEXT;