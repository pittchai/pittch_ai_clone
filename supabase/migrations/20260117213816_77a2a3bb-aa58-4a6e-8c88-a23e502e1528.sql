-- Create a function to efficiently get unenriched leads
-- Uses LEFT JOIN to find leads without recent enrichments
CREATE OR REPLACE FUNCTION get_unenriched_leads(
  batch_limit INT DEFAULT 10,
  refresh_days INT DEFAULT 7,
  force_all BOOLEAN DEFAULT FALSE
)
RETURNS TABLE(id UUID, name TEXT, website TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cutoff_date TIMESTAMPTZ := NOW() - (refresh_days || ' days')::INTERVAL;
BEGIN
  IF force_all THEN
    -- Return all leads with websites, ignoring enrichment status
    RETURN QUERY
    SELECT lp.id, lp.name, lp.website
    FROM lead_pool lp
    WHERE lp.website IS NOT NULL AND lp.website != ''
    ORDER BY lp.id
    LIMIT batch_limit;
  ELSE
    -- Return only leads that haven't been enriched recently
    RETURN QUERY
    SELECT lp.id, lp.name, lp.website
    FROM lead_pool lp
    LEFT JOIN lead_enrichments le ON lp.id = le.lead_id
    WHERE lp.website IS NOT NULL 
      AND lp.website != ''
      AND (le.id IS NULL OR le.enriched_at < cutoff_date)
    ORDER BY lp.id
    LIMIT batch_limit;
  END IF;
END;
$$;