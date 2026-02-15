-- Create table for email credit refund requests
CREATE TABLE public.email_credit_refund_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  email_sequence_id UUID REFERENCES public.email_sequences(id) ON DELETE SET NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied')),
  admin_notes TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Prevent duplicate requests for the same email sequence
  CONSTRAINT unique_refund_request UNIQUE (email_sequence_id)
);

-- Enable RLS
ALTER TABLE public.email_credit_refund_requests ENABLE ROW LEVEL SECURITY;

-- Users can insert their own refund requests
CREATE POLICY "Users can create their own refund requests"
ON public.email_credit_refund_requests
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own refund requests
CREATE POLICY "Users can view their own refund requests"
ON public.email_credit_refund_requests
FOR SELECT
USING (auth.uid() = user_id);

-- Admins can view all refund requests
CREATE POLICY "Admins can view all refund requests"
ON public.email_credit_refund_requests
FOR SELECT
USING (has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Admins can update refund requests (for approve/deny)
CREATE POLICY "Admins can update refund requests"
ON public.email_credit_refund_requests
FOR UPDATE
USING (has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster lookups
CREATE INDEX idx_refund_requests_user_id ON public.email_credit_refund_requests(user_id);
CREATE INDEX idx_refund_requests_status ON public.email_credit_refund_requests(status);
CREATE INDEX idx_refund_requests_email_sequence_id ON public.email_credit_refund_requests(email_sequence_id);