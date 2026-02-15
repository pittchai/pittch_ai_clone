-- Create portfolio_views table for tracking page visits
CREATE TABLE public.portfolio_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.creator_portfolios(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  referrer TEXT,
  country TEXT,
  device_type TEXT,
  session_duration_ms INTEGER,
  viewed_at TIMESTAMPTZ DEFAULT now()
);

-- Create portfolio_events table for tracking interactions
CREATE TABLE public.portfolio_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES public.creator_portfolios(id) ON DELETE CASCADE,
  view_id UUID REFERENCES public.portfolio_views(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  event_data JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for efficient queries
CREATE INDEX idx_portfolio_views_portfolio_id ON public.portfolio_views(portfolio_id);
CREATE INDEX idx_portfolio_views_viewed_at ON public.portfolio_views(viewed_at);
CREATE INDEX idx_portfolio_views_visitor ON public.portfolio_views(portfolio_id, visitor_id);
CREATE INDEX idx_portfolio_events_portfolio_id ON public.portfolio_events(portfolio_id);
CREATE INDEX idx_portfolio_events_type ON public.portfolio_events(event_type);
CREATE INDEX idx_portfolio_events_created ON public.portfolio_events(created_at);

-- Enable RLS
ALTER TABLE public.portfolio_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_events ENABLE ROW LEVEL SECURITY;

-- Views table policies: Anyone can insert (for tracking), owner can read
CREATE POLICY "Anyone can insert portfolio views"
  ON public.portfolio_views FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Portfolio owners can view their analytics"
  ON public.portfolio_views FOR SELECT TO authenticated
  USING (portfolio_id IN (
    SELECT id FROM public.creator_portfolios WHERE user_id = auth.uid()
  ));

-- Events table policies: Same pattern
CREATE POLICY "Anyone can insert portfolio events"
  ON public.portfolio_events FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Portfolio owners can view their events"
  ON public.portfolio_events FOR SELECT TO authenticated
  USING (portfolio_id IN (
    SELECT id FROM public.creator_portfolios WHERE user_id = auth.uid()
  ));