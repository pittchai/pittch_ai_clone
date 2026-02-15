-- Create admin_actions audit log table for tracking admin operations
CREATE TABLE public.admin_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL,
  admin_user_id UUID NOT NULL,
  target_user_id UUID NOT NULL,
  target_user_email TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  deleted_counts JSONB DEFAULT '{}'::jsonb,
  toggles_used JSONB DEFAULT '{}'::jsonb,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs (immutable - no UPDATE or DELETE)
CREATE POLICY "Admins can view audit logs"
ON public.admin_actions
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Only admins can insert audit logs
CREATE POLICY "Admins can insert audit logs"
ON public.admin_actions
FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Block all updates (immutable audit log)
CREATE POLICY "Block all updates on audit logs"
ON public.admin_actions
FOR UPDATE
USING (false);

-- Block all deletes (immutable audit log)
CREATE POLICY "Block all deletes on audit logs"
ON public.admin_actions
FOR DELETE
USING (false);

-- Create index for efficient lookups
CREATE INDEX idx_admin_actions_target_user ON public.admin_actions(target_user_id);
CREATE INDEX idx_admin_actions_admin_user ON public.admin_actions(admin_user_id);
CREATE INDEX idx_admin_actions_created_at ON public.admin_actions(created_at DESC);