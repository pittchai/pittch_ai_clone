-- Add brand_id column to invoices table to link invoices to campaign brands
ALTER TABLE public.invoices 
ADD COLUMN brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL;