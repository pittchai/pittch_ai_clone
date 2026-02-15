-- Create email_clicks table to track link clicks
CREATE TABLE public.email_clicks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email_sequence_id UUID NOT NULL REFERENCES public.email_sequences(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  clicked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.email_clicks ENABLE ROW LEVEL SECURITY;

-- Users can view clicks for their campaigns
CREATE POLICY "Users can view clicks from their campaigns"
ON public.email_clicks
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM email_sequences es
  JOIN campaigns c ON c.id = es.campaign_id
  WHERE es.id = email_clicks.email_sequence_id
  AND c.user_id = auth.uid()
));

-- Create index for faster lookups
CREATE INDEX idx_email_clicks_sequence ON public.email_clicks(email_sequence_id);