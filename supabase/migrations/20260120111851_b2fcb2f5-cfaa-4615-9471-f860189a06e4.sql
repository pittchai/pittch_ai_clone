-- Add include_portfolio_link column to campaigns table
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS include_portfolio_link BOOLEAN DEFAULT true;