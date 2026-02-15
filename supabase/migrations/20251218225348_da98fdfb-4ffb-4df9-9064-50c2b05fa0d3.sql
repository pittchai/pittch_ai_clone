-- Fix 1: Update email_providers SELECT policy to explicitly deny anonymous access
DROP POLICY IF EXISTS "Users can view their own email providers" ON public.email_providers;
CREATE POLICY "Users can view their own email providers"
ON public.email_providers FOR SELECT
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

-- Fix 2: Update brands SELECT policy to explicitly deny anonymous access
DROP POLICY IF EXISTS "Users can view brands from their campaigns" ON public.brands;
CREATE POLICY "Users can view brands from their campaigns"
ON public.brands FOR SELECT
USING (auth.uid() IS NOT NULL AND EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = brands.campaign_id
  AND campaigns.user_id = auth.uid()
));

-- Fix 3: Add user SELECT policy to ai_rate_limits for proper isolation
CREATE POLICY "Users can view their own rate limits"
ON public.ai_rate_limits FOR SELECT
USING (auth.uid() = user_id);