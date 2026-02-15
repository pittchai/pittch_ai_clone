-- Create brand_requests table
CREATE TABLE public.brand_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  brand_name TEXT NOT NULL,
  brand_url TEXT,
  region TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  fulfilled_at TIMESTAMP WITH TIME ZONE,
  fulfilled_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.brand_requests ENABLE ROW LEVEL SECURITY;

-- Users can insert their own requests
CREATE POLICY "Users can create their own brand requests"
ON public.brand_requests
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own requests
CREATE POLICY "Users can view their own brand requests"
ON public.brand_requests
FOR SELECT
USING (auth.uid() = user_id);

-- Admins can view all requests
CREATE POLICY "Admins can view all brand requests"
ON public.brand_requests
FOR SELECT
USING (has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Admins can update all requests
CREATE POLICY "Admins can update brand requests"
ON public.brand_requests
FOR UPDATE
USING (has_role(auth.uid(), 'super_admin'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

-- Add updated_at trigger
CREATE TRIGGER update_brand_requests_updated_at
BEFORE UPDATE ON public.brand_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();