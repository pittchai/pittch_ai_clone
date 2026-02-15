-- Create a table to track subscription sync anomalies for monitoring
CREATE TABLE IF NOT EXISTS public.subscription_sync_anomalies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  user_email TEXT,
  anomaly_type TEXT NOT NULL, -- 'stale_db_active_stripe', 'redirect_blocked', 'duplicate_checkout_attempt'
  source_component TEXT NOT NULL, -- 'auth', 'subscription_guard', 'subscribe_page', 'checkout', 'onboarding'
  db_access_status TEXT,
  stripe_subscribed BOOLEAN,
  stripe_plan TEXT,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add index for querying by user and time
CREATE INDEX idx_subscription_sync_anomalies_user_id ON public.subscription_sync_anomalies(user_id);
CREATE INDEX idx_subscription_sync_anomalies_created_at ON public.subscription_sync_anomalies(created_at DESC);
CREATE INDEX idx_subscription_sync_anomalies_type ON public.subscription_sync_anomalies(anomaly_type);

-- RLS: Only admins can view anomalies (service role for edge functions)
ALTER TABLE public.subscription_sync_anomalies ENABLE ROW LEVEL SECURITY;

-- No public access - only service role can insert/read
CREATE POLICY "Service role only" ON public.subscription_sync_anomalies
  FOR ALL USING (false);

-- Add comment for documentation
COMMENT ON TABLE public.subscription_sync_anomalies IS 'Tracks subscription state mismatches between DB and Stripe for monitoring and debugging';