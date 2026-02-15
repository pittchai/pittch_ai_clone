-- Create promo_codes table
CREATE TABLE public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  plan subscription_plan NOT NULL,
  max_uses integer DEFAULT NULL,
  current_uses integer DEFAULT 0,
  is_active boolean DEFAULT true,
  expires_at timestamp with time zone DEFAULT NULL,
  created_at timestamp with time zone DEFAULT now()
);

-- Create promo_code_redemptions table
CREATE TABLE public.promo_code_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid REFERENCES public.promo_codes(id) ON DELETE CASCADE NOT NULL,
  user_id uuid NOT NULL,
  redeemed_at timestamp with time zone DEFAULT now(),
  UNIQUE (promo_code_id, user_id)
);

-- Enable RLS
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_code_redemptions ENABLE ROW LEVEL SECURITY;

-- RLS policies for promo_codes (read-only for authenticated users)
CREATE POLICY "Authenticated users can view active promo codes" ON public.promo_codes
  FOR SELECT USING (auth.uid() IS NOT NULL AND is_active = true);

-- RLS policies for promo_code_redemptions
CREATE POLICY "Users can view their own redemptions" ON public.promo_code_redemptions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own redemptions" ON public.promo_code_redemptions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Insert the GIseleg promo code for Pro plan
INSERT INTO public.promo_codes (code, plan, is_active)
VALUES ('GIseleg', 'pro', true);