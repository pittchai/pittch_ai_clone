-- Create brand_lists table
CREATE TABLE public.brand_lists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create brand_list_items junction table
CREATE TABLE public.brand_list_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  list_id UUID NOT NULL REFERENCES public.brand_lists(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.lead_pool(id) ON DELETE CASCADE,
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(list_id, lead_id)
);

-- Add source_list_id to campaigns table
ALTER TABLE public.campaigns 
ADD COLUMN source_list_id UUID REFERENCES public.brand_lists(id) ON DELETE SET NULL;

-- Enable RLS on both tables
ALTER TABLE public.brand_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_list_items ENABLE ROW LEVEL SECURITY;

-- RLS policies for brand_lists
CREATE POLICY "Users can view their own lists"
ON public.brand_lists FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own lists"
ON public.brand_lists FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own lists"
ON public.brand_lists FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own non-default lists"
ON public.brand_lists FOR DELETE
USING (auth.uid() = user_id AND is_default = false);

-- RLS policies for brand_list_items (join through brand_lists to verify ownership)
CREATE POLICY "Users can view items in their own lists"
ON public.brand_list_items FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.brand_lists bl 
  WHERE bl.id = list_id AND bl.user_id = auth.uid()
));

CREATE POLICY "Users can add items to their own lists"
ON public.brand_list_items FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM public.brand_lists bl 
  WHERE bl.id = list_id AND bl.user_id = auth.uid()
));

CREATE POLICY "Users can remove items from their own lists"
ON public.brand_list_items FOR DELETE
USING (EXISTS (
  SELECT 1 FROM public.brand_lists bl 
  WHERE bl.id = list_id AND bl.user_id = auth.uid()
));

-- Create trigger for updated_at on brand_lists
CREATE TRIGGER update_brand_lists_updated_at
BEFORE UPDATE ON public.brand_lists
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Migrate existing favorites to new lists system
-- Step 1: Create default "Favorites" list for each user with existing favorites
INSERT INTO public.brand_lists (user_id, name, is_default)
SELECT DISTINCT user_id, 'Favorites', true
FROM public.brand_favorites;

-- Step 2: Migrate brand_favorites records to brand_list_items
INSERT INTO public.brand_list_items (list_id, lead_id, added_at)
SELECT bl.id, bf.lead_id, bf.created_at
FROM public.brand_favorites bf
JOIN public.brand_lists bl ON bl.user_id = bf.user_id AND bl.is_default = true;

-- Create indexes for performance
CREATE INDEX idx_brand_lists_user_id ON public.brand_lists(user_id);
CREATE INDEX idx_brand_list_items_list_id ON public.brand_list_items(list_id);
CREATE INDEX idx_brand_list_items_lead_id ON public.brand_list_items(lead_id);
CREATE INDEX idx_campaigns_source_list_id ON public.campaigns(source_list_id);