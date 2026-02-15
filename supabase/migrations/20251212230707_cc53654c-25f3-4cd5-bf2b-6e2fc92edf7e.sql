-- Create email_providers table to store OAuth tokens
CREATE TABLE public.email_providers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  provider TEXT NOT NULL DEFAULT 'gmail',
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  email_address TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, provider)
);

-- Enable RLS
ALTER TABLE public.email_providers ENABLE ROW LEVEL SECURITY;

-- Users can only view their own email providers
CREATE POLICY "Users can view their own email providers"
ON public.email_providers
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own email providers
CREATE POLICY "Users can insert their own email providers"
ON public.email_providers
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own email providers
CREATE POLICY "Users can update their own email providers"
ON public.email_providers
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own email providers
CREATE POLICY "Users can delete their own email providers"
ON public.email_providers
FOR DELETE
USING (auth.uid() = user_id);

-- Add updated_at trigger
CREATE TRIGGER update_email_providers_updated_at
BEFORE UPDATE ON public.email_providers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();