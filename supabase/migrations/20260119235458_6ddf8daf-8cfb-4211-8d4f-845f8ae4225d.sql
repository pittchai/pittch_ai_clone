-- Drop and recreate the ALL policies with proper USING and WITH CHECK clauses

-- Fix portfolio_videos policies
DROP POLICY IF EXISTS "Users can manage their portfolio videos" ON public.portfolio_videos;

CREATE POLICY "Users can view their portfolio videos"
  ON public.portfolio_videos FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert their portfolio videos"
  ON public.portfolio_videos FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can update their portfolio videos"
  ON public.portfolio_videos FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete their portfolio videos"
  ON public.portfolio_videos FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_videos.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

-- Fix portfolio_services policies
DROP POLICY IF EXISTS "Users can manage their portfolio services" ON public.portfolio_services;

CREATE POLICY "Users can view their portfolio services"
  ON public.portfolio_services FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert their portfolio services"
  ON public.portfolio_services FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can update their portfolio services"
  ON public.portfolio_services FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete their portfolio services"
  ON public.portfolio_services FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_services.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

-- Fix portfolio_brands policies
DROP POLICY IF EXISTS "Users can manage their portfolio brands" ON public.portfolio_brands;

CREATE POLICY "Users can view their portfolio brands"
  ON public.portfolio_brands FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can insert their portfolio brands"
  ON public.portfolio_brands FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can update their portfolio brands"
  ON public.portfolio_brands FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete their portfolio brands"
  ON public.portfolio_brands FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM creator_portfolios
    WHERE creator_portfolios.id = portfolio_brands.portfolio_id
    AND creator_portfolios.user_id = auth.uid()
  ));