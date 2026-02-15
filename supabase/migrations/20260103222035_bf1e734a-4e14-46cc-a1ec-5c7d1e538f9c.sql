-- Phase 2: Data Model Updates for Gmail Reply Tracking

-- Add columns to email_providers for scope and watch state
ALTER TABLE email_providers 
ADD COLUMN IF NOT EXISTS granted_scopes text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS watch_history_id text,
ADD COLUMN IF NOT EXISTS watch_expiration_ms bigint;

-- Add columns to email_sequences for Gmail message tracking
ALTER TABLE email_sequences
ADD COLUMN IF NOT EXISTS gmail_message_id text,
ADD COLUMN IF NOT EXISTS gmail_thread_id text,
ADD COLUMN IF NOT EXISTS rfc_message_id text,
ADD COLUMN IF NOT EXISTS reply_status text DEFAULT 'sent' CHECK (reply_status IN ('sent', 'replied', 'auto_reply', 'bounced'));

-- Create index for thread matching
CREATE INDEX IF NOT EXISTS idx_email_sequences_gmail_thread_id ON email_sequences(gmail_thread_id) WHERE gmail_thread_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_email_sequences_rfc_message_id ON email_sequences(rfc_message_id) WHERE rfc_message_id IS NOT NULL;

-- Create email_replies table
CREATE TABLE IF NOT EXISTS email_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email_sequence_id uuid REFERENCES email_sequences(id) ON DELETE SET NULL,
  campaign_id uuid REFERENCES campaigns(id) ON DELETE SET NULL,
  brand_id uuid REFERENCES brands(id) ON DELETE SET NULL,
  gmail_message_id text NOT NULL,
  gmail_thread_id text,
  from_email text NOT NULL,
  received_at timestamptz NOT NULL,
  snippet text,
  classification text NOT NULL CHECK (classification IN ('human_reply', 'auto_reply', 'bounce', 'other')),
  raw_headers_json jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, gmail_message_id)
);

-- Enable RLS on email_replies
ALTER TABLE email_replies ENABLE ROW LEVEL SECURITY;

-- RLS policies for email_replies
CREATE POLICY "Users can view their own replies"
  ON email_replies FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Block client insert on replies"
  ON email_replies FOR INSERT
  WITH CHECK (false);

CREATE POLICY "Block client update on replies"
  ON email_replies FOR UPDATE
  USING (false);

CREATE POLICY "Users can delete their own replies"
  ON email_replies FOR DELETE
  USING (auth.uid() = user_id);

-- Create gmail_api_audit_log table for compliance
CREATE TABLE IF NOT EXISTS gmail_api_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  method text NOT NULL,
  success boolean NOT NULL,
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on gmail_api_audit_log (service role only)
ALTER TABLE gmail_api_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Block all client access to audit log"
  ON gmail_api_audit_log FOR ALL
  USING (false)
  WITH CHECK (false);

-- Create index for audit log queries
CREATE INDEX IF NOT EXISTS idx_gmail_audit_log_user_id ON gmail_api_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_gmail_audit_log_created_at ON gmail_api_audit_log(created_at DESC);