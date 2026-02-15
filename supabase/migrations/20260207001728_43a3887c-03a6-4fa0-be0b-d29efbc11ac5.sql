-- Add needs_reauth column to email_providers table
ALTER TABLE email_providers
ADD COLUMN needs_reauth boolean DEFAULT false;

-- Add index for quick lookup of users needing reauth
CREATE INDEX idx_email_providers_needs_reauth 
ON email_providers(needs_reauth) 
WHERE needs_reauth = true;