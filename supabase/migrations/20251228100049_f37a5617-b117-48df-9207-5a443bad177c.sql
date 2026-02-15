-- Drop the existing policy that allows enumeration
DROP POLICY IF EXISTS "Authenticated users can view active promo codes" ON public.promo_codes;

-- Create a restrictive policy - only admins can view promo codes
-- The redeem-promo-code edge function uses service_role which bypasses RLS
CREATE POLICY "Only admins can view promo codes" ON public.promo_codes
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

-- Add admin management policies
CREATE POLICY "Only admins can insert promo codes" ON public.promo_codes
  FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update promo codes" ON public.promo_codes
  FOR UPDATE USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete promo codes" ON public.promo_codes
  FOR DELETE USING (has_role(auth.uid(), 'admin'));