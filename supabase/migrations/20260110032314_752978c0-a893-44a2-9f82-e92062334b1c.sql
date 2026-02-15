-- Create email_unsubscribes table to track unsubscribed recipients
CREATE TABLE public.email_unsubscribes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  user_id UUID NOT NULL,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  unsubscribed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  reason TEXT,
  ip_address TEXT,
  UNIQUE(email, user_id)
);

-- Enable Row Level Security
ALTER TABLE public.email_unsubscribes ENABLE ROW LEVEL SECURITY;

-- Users can view unsubscribes for their own campaigns
CREATE POLICY "Users can view their own unsubscribes"
  ON public.email_unsubscribes
  FOR SELECT
  USING (user_id = auth.uid());

-- Users can delete their own unsubscribes (for re-subscribing)
CREATE POLICY "Users can delete their own unsubscribes"
  ON public.email_unsubscribes
  FOR DELETE
  USING (user_id = auth.uid());

-- Allow inserts from service role (edge function uses service role)
CREATE POLICY "Allow insert for unsubscribe processing"
  ON public.email_unsubscribes
  FOR INSERT
  WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX idx_email_unsubscribes_email_user ON public.email_unsubscribes(email, user_id);
CREATE INDEX idx_email_unsubscribes_user_id ON public.email_unsubscribes(user_id);