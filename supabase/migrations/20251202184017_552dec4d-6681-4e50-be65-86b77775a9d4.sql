-- Add UPDATE policy for pitch_documents so users can edit their pitches
CREATE POLICY "Users can update their own pitch documents" 
ON public.pitch_documents 
FOR UPDATE 
USING (auth.uid() = user_id);