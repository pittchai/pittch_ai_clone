-- Add creator_strengths column to campaigns table for storing personal selling points
ALTER TABLE campaigns 
ADD COLUMN IF NOT EXISTS creator_strengths jsonb DEFAULT '{}'::jsonb;