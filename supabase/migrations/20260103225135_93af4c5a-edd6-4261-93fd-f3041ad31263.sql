-- Add status_history column to deals table for tracking deal status changes
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS status_history JSONB DEFAULT '[]'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.deals.status_history IS 'Array of status change events with timestamps: [{status, changed_at, changed_by}]';