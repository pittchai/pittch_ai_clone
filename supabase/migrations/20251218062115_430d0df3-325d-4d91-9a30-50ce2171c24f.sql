-- Fix 1: Add UPDATE and DELETE policies to campaign_pricing table
CREATE POLICY "Users can update pricing for their campaigns"
ON public.campaign_pricing FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = campaign_pricing.campaign_id
  AND campaigns.user_id = auth.uid()
));

CREATE POLICY "Users can delete pricing from their campaigns"
ON public.campaign_pricing FOR DELETE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = campaign_pricing.campaign_id
  AND campaigns.user_id = auth.uid()
));

-- Fix 2: Add UPDATE and DELETE policies to brands table
CREATE POLICY "Users can update brands from their campaigns"
ON public.brands FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = brands.campaign_id
  AND campaigns.user_id = auth.uid()
));

CREATE POLICY "Users can delete brands from their campaigns"
ON public.brands FOR DELETE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = brands.campaign_id
  AND campaigns.user_id = auth.uid()
));

-- Fix 3: Restore SECURITY DEFINER on set_subscription_limits function
CREATE OR REPLACE FUNCTION public.set_subscription_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Set limits based on plan
  IF NEW.plan = 'growth' THEN
    NEW.contacts_limit := 200;
    NEW.emails_limit := 200;
    NEW.ai_credits_limit := 200;
  ELSIF NEW.plan = 'pro' THEN
    NEW.contacts_limit := 500;
    NEW.emails_limit := 500;
    NEW.ai_credits_limit := 500;
  ELSIF NEW.plan = 'free' AND NEW.is_trial = true THEN
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 20;
  ELSE
    NEW.contacts_limit := 10;
    NEW.emails_limit := 10;
    NEW.ai_credits_limit := 0;
  END IF;
  
  -- Reset usage counters when plan changes
  IF OLD.plan IS DISTINCT FROM NEW.plan THEN
    NEW.contacts_used := 0;
    NEW.emails_used := 0;
    NEW.ai_credits_used := 0;
  END IF;
  
  RETURN NEW;
END;
$function$;