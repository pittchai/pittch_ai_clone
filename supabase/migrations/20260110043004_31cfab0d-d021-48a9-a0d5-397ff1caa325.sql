-- Create function to count brands per campaign (bypasses 1000 row limit)
CREATE OR REPLACE FUNCTION get_campaign_brand_counts(p_campaign_ids UUID[])
RETURNS TABLE(campaign_id UUID, brand_count BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    b.campaign_id,
    COUNT(*) as brand_count
  FROM brands b
  WHERE b.campaign_id = ANY(p_campaign_ids)
  GROUP BY b.campaign_id;
$$;