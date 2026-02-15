-- Rename forq_profiles table to millie_profiles
ALTER TABLE public.forq_profiles RENAME TO millie_profiles;

-- Rename forq_conversations table to millie_conversations
ALTER TABLE public.forq_conversations RENAME TO millie_conversations;

-- Rename the triggers
ALTER TRIGGER update_forq_profiles_updated_at ON public.millie_profiles RENAME TO update_millie_profiles_updated_at;
ALTER TRIGGER update_forq_conversations_updated_at ON public.millie_conversations RENAME TO update_millie_conversations_updated_at;