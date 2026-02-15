-- Add UPDATE and DELETE policies for email_sequences
CREATE POLICY "Users can update email sequences from their campaigns"
ON public.email_sequences
FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = email_sequences.campaign_id
  AND campaigns.user_id = auth.uid()
));

CREATE POLICY "Users can delete email sequences from their campaigns"
ON public.email_sequences
FOR DELETE
USING (EXISTS (
  SELECT 1 FROM campaigns
  WHERE campaigns.id = email_sequences.campaign_id
  AND campaigns.user_id = auth.uid()
));