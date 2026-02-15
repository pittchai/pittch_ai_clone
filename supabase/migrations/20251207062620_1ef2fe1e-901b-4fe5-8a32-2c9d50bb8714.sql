-- Create forq_profiles table for creator profile storage
CREATE TABLE public.forq_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  niche TEXT,
  specialties TEXT[] DEFAULT '{}',
  rate_floor NUMERIC,
  rate_ceiling NUMERIC,
  strengths TEXT[] DEFAULT '{}',
  weaknesses TEXT[] DEFAULT '{}',
  brands_worked_with TEXT[] DEFAULT '{}',
  target_industries TEXT[] DEFAULT '{}',
  communication_tone TEXT DEFAULT 'professional',
  accepts_gifted_deals BOOLEAN DEFAULT false,
  red_flags_to_watch TEXT[] DEFAULT '{}',
  content_style TEXT,
  follower_count INTEGER,
  notes JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create forq_conversations table for chat history
CREATE TABLE public.forq_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]',
  topic TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.forq_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forq_conversations ENABLE ROW LEVEL SECURITY;

-- RLS policies for forq_profiles
CREATE POLICY "Users can view their own forq profile" ON public.forq_profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own forq profile" ON public.forq_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own forq profile" ON public.forq_profiles
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS policies for forq_conversations
CREATE POLICY "Users can view their own conversations" ON public.forq_conversations
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own conversations" ON public.forq_conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own conversations" ON public.forq_conversations
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own conversations" ON public.forq_conversations
  FOR DELETE USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_forq_profiles_updated_at
  BEFORE UPDATE ON public.forq_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_forq_conversations_updated_at
  BEFORE UPDATE ON public.forq_conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();