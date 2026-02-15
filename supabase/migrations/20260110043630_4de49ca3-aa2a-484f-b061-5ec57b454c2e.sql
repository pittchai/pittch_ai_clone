-- Add brand_count column to campaigns table
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS brand_count INTEGER DEFAULT 0;

-- Create function to update brand count
CREATE OR REPLACE FUNCTION update_campaign_brand_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE campaigns SET brand_count = (
      SELECT COUNT(*) FROM brands WHERE campaign_id = NEW.campaign_id
    ) WHERE id = NEW.campaign_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE campaigns SET brand_count = (
      SELECT COUNT(*) FROM brands WHERE campaign_id = OLD.campaign_id
    ) WHERE id = OLD.campaign_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Create trigger on brands table
DROP TRIGGER IF EXISTS trigger_update_campaign_brand_count ON brands;
CREATE TRIGGER trigger_update_campaign_brand_count
AFTER INSERT OR DELETE ON brands
FOR EACH ROW
EXECUTE FUNCTION update_campaign_brand_count();

-- Backfill existing data
UPDATE campaigns c SET brand_count = (
  SELECT COUNT(*) FROM brands b WHERE b.campaign_id = c.id
);