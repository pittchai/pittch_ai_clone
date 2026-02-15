-- Allow authenticated users to delete from lead_pool (admin access controlled via edge function)
CREATE POLICY "Authenticated users can delete from lead pool"
ON public.lead_pool
FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Allow authenticated users to insert into lead_pool (admin access controlled via edge function)
CREATE POLICY "Authenticated users can insert into lead pool"
ON public.lead_pool
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);