-- Update the JSONB key 'forq_coaching_focus' to 'millie_coaching_focus' in content_profile
UPDATE public.millie_profiles 
SET content_profile = content_profile - 'forq_coaching_focus' || 
  jsonb_build_object('millie_coaching_focus', COALESCE(content_profile->'forq_coaching_focus', '[]'::jsonb))
WHERE content_profile ? 'forq_coaching_focus';