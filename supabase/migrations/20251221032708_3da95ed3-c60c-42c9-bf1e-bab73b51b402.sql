-- Create auth rate limits table for brute force protection
CREATE TABLE public.auth_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL, -- email or IP address
  attempt_type text NOT NULL, -- 'login', 'signup', 'password_reset'
  attempt_timestamps timestamptz[] DEFAULT '{}'::timestamptz[],
  blocked_until timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(identifier, attempt_type)
);

-- Enable RLS - block all client access, only edge functions with service role can access
ALTER TABLE public.auth_rate_limits ENABLE ROW LEVEL SECURITY;

-- No client policies - only service role can access
CREATE POLICY "Block all client access to auth rate limits"
ON public.auth_rate_limits
FOR ALL
USING (false)
WITH CHECK (false);

-- Index for fast lookups
CREATE INDEX idx_auth_rate_limits_identifier ON public.auth_rate_limits(identifier, attempt_type);
CREATE INDEX idx_auth_rate_limits_blocked ON public.auth_rate_limits(blocked_until) WHERE blocked_until IS NOT NULL;