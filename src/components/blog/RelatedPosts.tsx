import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Calendar, ArrowRight } from 'lucide-react';

interface RelatedPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  featured_image_url: string | null;
  published_at: string;
  categories?: { name: string; slug: string }[];
}

interface RelatedPostsProps {
  currentPostId: string;
  categoryIds: string[];
}

const RelatedPosts = ({ currentPostId, categoryIds }: RelatedPostsProps) => {
  const [relatedPosts, setRelatedPosts] = useState<RelatedPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchRelatedPosts();
  }, [currentPostId, categoryIds]);

  const fetchRelatedPosts = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('blog_posts')
        .select(`
          id,
          title,
          slug,
          excerpt,
          featured_image_url,
          published_at,
          blog_post_categories(blog_categories(name, slug))
        `)
        .eq('status', 'published')
        .neq('id', currentPostId)
        .order('published_at', { ascending: false })
        .limit(3);

      const { data, error } = await query;

      if (error) throw error;

      // If we have category IDs, prioritize posts with matching categories
      let posts = (data || []).map((post: any) => ({
        ...post,
        categories: post.blog_post_categories?.map((pc: any) => pc.blog_categories).filter(Boolean) || [],
      }));

      // Sort by category match if we have categories
      if (categoryIds.length > 0) {
        posts = posts.sort((a: RelatedPost, b: RelatedPost) => {
          const aMatches = a.categories?.filter(c => categoryIds.includes(c.slug)).length || 0;
          const bMatches = b.categories?.filter(c => categoryIds.includes(c.slug)).length || 0;
          return bMatches - aMatches;
        });
      }

      setRelatedPosts(posts.slice(0, 3));
    } catch (error) {
      console.error('Error fetching related posts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || relatedPosts.length === 0) {
    return null;
  }

  return (
    <section className="border-t pt-12 mt-12">
      <h2 className="text-2xl font-bold mb-6">Related Posts</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {relatedPosts.map(post => (
          <Link key={post.id} to={`/blog/${post.slug}`}>
            <Card className="h-full hover:shadow-lg transition-shadow group overflow-hidden">
              {post.featured_image_url && (
                <div className="aspect-video overflow-hidden">
                  <img
                    src={post.featured_image_url}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}
              <CardContent className="p-4">
                <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-2">
                  {post.title}
                </h3>
                {post.excerpt && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(post.published_at), 'MMM d, yyyy')}
                  </span>
                  <span className="flex items-center gap-1 text-primary group-hover:translate-x-1 transition-transform">
                    Read more <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default RelatedPosts;
