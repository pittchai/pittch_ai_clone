-- Create pending_subscriptions table for storing unmatched Stripe payments
CREATE TABLE public.pending_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  stripe_customer_id TEXT NOT NULL,
  stripe_subscription_id TEXT NOT NULL,
  stripe_checkout_session_id TEXT,
  plan TEXT NOT NULL, -- 'growth' or 'pro'
  status TEXT DEFAULT 'pending', -- pending, claimed, expired
  payment_amount INTEGER, -- in cents
  coupon_code TEXT, -- track which discount was used
  claimed_by_user_id UUID,
  claimed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX idx_pending_subscriptions_email ON public.pending_subscriptions(email);
CREATE INDEX idx_pending_subscriptions_status ON public.pending_subscriptions(status);
CREATE INDEX idx_pending_subscriptions_session ON public.pending_subscriptions(stripe_checkout_session_id);

-- RLS: Only service role can access (no public access needed)
ALTER TABLE public.pending_subscriptions ENABLE ROW LEVEL SECURITY;

-- Add updated_at trigger
CREATE TRIGGER update_pending_subscriptions_updated_at
  BEFORE UPDATE ON public.pending_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();