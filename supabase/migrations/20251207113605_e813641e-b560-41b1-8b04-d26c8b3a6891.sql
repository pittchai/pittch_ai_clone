-- Add archived column to invoices table
ALTER TABLE public.invoices 
ADD COLUMN archived boolean NOT NULL DEFAULT false;

-- Add archived_at timestamp for tracking
ALTER TABLE public.invoices 
ADD COLUMN archived_at timestamp with time zone DEFAULT null;