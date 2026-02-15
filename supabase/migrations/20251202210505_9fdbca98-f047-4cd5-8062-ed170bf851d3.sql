-- Add 'growth' to subscription_plan enum
ALTER TYPE subscription_plan ADD VALUE 'growth';

-- Add usage tracking columns to subscriptions table
ALTER TABLE subscriptions 
ADD COLUMN contacts_used INTEGER DEFAULT 0,
ADD COLUMN emails_used INTEGER DEFAULT 0,
ADD COLUMN contacts_limit INTEGER DEFAULT 0,
ADD COLUMN emails_limit INTEGER DEFAULT 0;