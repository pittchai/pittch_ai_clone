-- =============================================
-- PHASE 1: WordPress-Level Blog System Database Schema
-- =============================================

-- 1. Create blog_authors table
CREATE TABLE public.blog_authors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  bio TEXT,
  avatar_url TEXT,
  website TEXT,
  twitter TEXT,
  linkedin TEXT,
  instagram TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Create blog_tags table
CREATE TABLE public.blog_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  meta_title TEXT,
  meta_description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Create blog_post_tags junction table
CREATE TABLE public.blog_post_tags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(post_id, tag_id)
);

-- 4. Create blog_redirects table (301 redirect manager)
CREATE TABLE public.blog_redirects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  from_path TEXT NOT NULL UNIQUE,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  hits INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 5. Create blog_post_revisions table (version history)
CREATE TABLE public.blog_post_revisions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  revision_number INTEGER NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 6. Alter blog_posts table with new SEO columns
ALTER TABLE public.blog_posts
ADD COLUMN IF NOT EXISTS author_id UUID REFERENCES public.blog_authors(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS target_keyword TEXT,
ADD COLUMN IF NOT EXISTS meta_robots TEXT DEFAULT 'index,follow',
ADD COLUMN IF NOT EXISTS og_image_url TEXT,
ADD COLUMN IF NOT EXISTS last_modified_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS reading_time_minutes INTEGER,
ADD COLUMN IF NOT EXISTS faq_schema JSONB,
ADD COLUMN IF NOT EXISTS enable_comments BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS canonical_url TEXT;

-- 7. Alter blog_categories table with SEO columns
ALTER TABLE public.blog_categories
ADD COLUMN IF NOT EXISTS meta_title TEXT,
ADD COLUMN IF NOT EXISTS meta_description TEXT,
ADD COLUMN IF NOT EXISTS featured_image_url TEXT;

-- 8. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_blog_authors_slug ON public.blog_authors(slug);
CREATE INDEX IF NOT EXISTS idx_blog_authors_user_id ON public.blog_authors(user_id);
CREATE INDEX IF NOT EXISTS idx_blog_tags_slug ON public.blog_tags(slug);
CREATE INDEX IF NOT EXISTS idx_blog_post_tags_post_id ON public.blog_post_tags(post_id);
CREATE INDEX IF NOT EXISTS idx_blog_post_tags_tag_id ON public.blog_post_tags(tag_id);
CREATE INDEX IF NOT EXISTS idx_blog_redirects_from_path ON public.blog_redirects(from_path);
CREATE INDEX IF NOT EXISTS idx_blog_post_revisions_post_id ON public.blog_post_revisions(post_id);
CREATE INDEX IF NOT EXISTS idx_blog_posts_author_id ON public.blog_posts(author_id);
CREATE INDEX IF NOT EXISTS idx_blog_posts_target_keyword ON public.blog_posts(target_keyword);

-- 9. Enable RLS on new tables
ALTER TABLE public.blog_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_revisions ENABLE ROW LEVEL SECURITY;

-- 10. RLS Policies for blog_authors
CREATE POLICY "Authors are publicly readable"
ON public.blog_authors FOR SELECT
USING (true);

CREATE POLICY "Admins can manage authors"
ON public.blog_authors FOR ALL
USING (public.has_any_admin_role(auth.uid()));

-- 11. RLS Policies for blog_tags
CREATE POLICY "Tags are publicly readable"
ON public.blog_tags FOR SELECT
USING (true);

CREATE POLICY "Admins can manage tags"
ON public.blog_tags FOR ALL
USING (public.has_any_admin_role(auth.uid()));

-- 12. RLS Policies for blog_post_tags
CREATE POLICY "Post tags are publicly readable"
ON public.blog_post_tags FOR SELECT
USING (true);

CREATE POLICY "Admins can manage post tags"
ON public.blog_post_tags FOR ALL
USING (public.has_any_admin_role(auth.uid()));

-- 13. RLS Policies for blog_redirects
CREATE POLICY "Redirects are publicly readable"
ON public.blog_redirects FOR SELECT
USING (true);

CREATE POLICY "Admins can manage redirects"
ON public.blog_redirects FOR ALL
USING (public.has_any_admin_role(auth.uid()));

-- 14. RLS Policies for blog_post_revisions
CREATE POLICY "Revisions readable by admins"
ON public.blog_post_revisions FOR SELECT
USING (public.has_any_admin_role(auth.uid()));

CREATE POLICY "Admins can manage revisions"
ON public.blog_post_revisions FOR ALL
USING (public.has_any_admin_role(auth.uid()));

-- 15. Update triggers for updated_at columns
CREATE TRIGGER update_blog_authors_updated_at
  BEFORE UPDATE ON public.blog_authors
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_blog_tags_updated_at
  BEFORE UPDATE ON public.blog_tags
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_blog_redirects_updated_at
  BEFORE UPDATE ON public.blog_redirects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 16. Function to calculate reading time
CREATE OR REPLACE FUNCTION public.calculate_reading_time(content TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  word_count INTEGER;
  words_per_minute INTEGER := 200;
BEGIN
  -- Strip HTML tags and count words
  word_count := array_length(regexp_split_to_array(regexp_replace(content, '<[^>]*>', '', 'g'), '\s+'), 1);
  RETURN GREATEST(1, CEIL(word_count::DECIMAL / words_per_minute));
END;
$$;

-- 17. Trigger to auto-calculate reading time on blog_posts
CREATE OR REPLACE FUNCTION public.blog_post_before_save()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Calculate reading time
  NEW.reading_time_minutes := calculate_reading_time(NEW.content);
  
  -- Set last_modified_at
  NEW.last_modified_at := now();
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER blog_post_before_save_trigger
  BEFORE INSERT OR UPDATE ON public.blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.blog_post_before_save();