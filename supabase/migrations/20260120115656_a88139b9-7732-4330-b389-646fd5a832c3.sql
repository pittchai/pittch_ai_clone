-- Add columns for external portfolio support
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS use_external_portfolio BOOLEAN DEFAULT false;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS external_portfolio_url TEXT;