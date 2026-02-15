-- Create invoice status enum
CREATE TYPE public.invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');

-- Create invoices table
CREATE TABLE public.invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  deal_id UUID REFERENCES public.deals(id) ON DELETE SET NULL,
  brand_name TEXT NOT NULL,
  brand_contact_email TEXT NOT NULL,
  brand_contact_name TEXT,
  invoice_number TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  due_date DATE NOT NULL,
  payment_terms TEXT NOT NULL DEFAULT 'Net 30',
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  late_fee_percentage NUMERIC,
  status invoice_status NOT NULL DEFAULT 'draft',
  sent_at TIMESTAMP WITH TIME ZONE,
  paid_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  invoice_email_subject TEXT,
  invoice_email_body TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create invoice reminders table
CREATE TABLE public.invoice_reminders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  days_offset INTEGER NOT NULL DEFAULT 0,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_reminders ENABLE ROW LEVEL SECURITY;

-- RLS policies for invoices
CREATE POLICY "Users can view their own invoices"
ON public.invoices FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own invoices"
ON public.invoices FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own invoices"
ON public.invoices FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own invoices"
ON public.invoices FOR DELETE
USING (auth.uid() = user_id);

-- RLS policies for invoice reminders
CREATE POLICY "Users can view reminders for their invoices"
ON public.invoice_reminders FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.invoices
  WHERE invoices.id = invoice_reminders.invoice_id
  AND invoices.user_id = auth.uid()
));

CREATE POLICY "Users can create reminders for their invoices"
ON public.invoice_reminders FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM public.invoices
  WHERE invoices.id = invoice_reminders.invoice_id
  AND invoices.user_id = auth.uid()
));

CREATE POLICY "Users can update reminders for their invoices"
ON public.invoice_reminders FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM public.invoices
  WHERE invoices.id = invoice_reminders.invoice_id
  AND invoices.user_id = auth.uid()
));

CREATE POLICY "Users can delete reminders for their invoices"
ON public.invoice_reminders FOR DELETE
USING (EXISTS (
  SELECT 1 FROM public.invoices
  WHERE invoices.id = invoice_reminders.invoice_id
  AND invoices.user_id = auth.uid()
));

-- Add trigger for updated_at
CREATE TRIGGER update_invoices_updated_at
BEFORE UPDATE ON public.invoices
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();