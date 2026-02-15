import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Calendar, Eye, ArrowLeft, Loader2, FolderOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Helmet } from 'react-helmet-async';
import Breadcrumbs from '@/components/blog/Breadcrumbs';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  featured_image_url: string | null;
  published_at: string;
  views_count: number;
  reading_time_minutes: number | null;
}

interface BlogCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  meta_title: string | null;
  meta_description: string | null;
  featured_image_url: string | null;
}

const BlogCategory = () => {
  const { slug } = useParams();
  const [category, setCategory] = useState<BlogCategory | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (slug) {
      fetchCategoryAndPosts();
    }
  }, [slug]);

  const fetchCategoryAndPosts = async () => {
    setIsLoading(true);
    try {
      // Fetch category info
      const { data: categoryData, error: categoryError } = await supabase
        .from('blog_categories')
        .select('*')
        .eq('slug', slug)
        .single();

      if (categoryError) throw categoryError;
      setCategory(categoryData);

      // Fetch posts in this category
      const { data: postCategoriesData, error: postCategoriesError } = await supabase
        .from('blog_post_categories')
        .select('post_id')
        .eq('category_id', categoryData.id);

      if (postCategoriesError) throw postCategoriesError;

      const postIds = postCategoriesData?.map(pc => pc.post_id) || [];

      if (postIds.length > 0) {
        const { data: postsData, error: postsError } = await supabase
          .from('blog_posts')
          .select('id, title, slug, excerpt, featured_image_url, published_at, views_count, reading_time_minutes')
          .eq('status', 'published')
          .in('id', postIds)
          .order('published_at', { ascending: false });

        if (postsError) throw postsError;
        setPosts(postsData || []);
      } else {
        setPosts([]);
      }
    } catch (error) {
      console.error('Error fetching category:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!category) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold mb-4">Category not found</h1>
        <Link to="/blog">
          <Button>Back to Blog</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{category.meta_title || `${category.name} - Pittch Blog`}</title>
        <meta name="description" content={category.meta_description || category.description || `Articles in ${category.name} category`} />
        <meta property="og:title" content={category.meta_title || `${category.name} - Pittch Blog`} />
        <meta property="og:description" content={category.meta_description || category.description || `Articles in ${category.name} category`} />
        {category.featured_image_url && <meta property="og:image" content={category.featured_image_url} />}
        <link rel="canonical" href={`https://pittch.com/blog/category/${category.slug}`} />
      </Helmet>

      <div className="min-h-screen bg-white">
        <div className="container mx-auto px-4 py-12 max-w-6xl">
          <Breadcrumbs
            items={[
              { label: 'Blog', href: '/blog' },
              { label: category.name }
            ]}
            className="mb-6"
          />

          {/* Category Header */}
          {category.featured_image_url && (
            <div className="relative h-48 md:h-64 rounded-xl overflow-hidden mb-8">
              <img
                src={category.featured_image_url}
                alt={category.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-0 left-0 p-6 text-white">
                <h1 className="text-3xl md:text-4xl font-bold">{category.name}</h1>
                {category.description && (
                  <p className="text-white/80 mt-2 max-w-2xl">{category.description}</p>
                )}
              </div>
            </div>
          )}

          {!category.featured_image_url && (
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <FolderOpen className="h-6 w-6 text-primary" />
                <h1 className="text-3xl md:text-4xl font-bold text-gray-900">{category.name}</h1>
              </div>
              {category.description && (
                <p className="text-lg text-gray-600 mt-2">{category.description}</p>
              )}
              <p className="text-muted-foreground mt-2">{posts.length} article{posts.length !== 1 ? 's' : ''}</p>
            </div>
          )}

          {posts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No posts in this category yet.</p>
                <Link to="/blog" className="mt-4 inline-block">
                  <Button variant="outline">
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Blog
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map(post => (
                <Link key={post.id} to={`/blog/${post.slug}`}>
                  <Card className="h-full hover:shadow-lg transition-shadow overflow-hidden">
                    {post.featured_image_url && (
                      <img
                        src={post.featured_image_url}
                        alt={post.title}
                        className="w-full h-48 object-cover"
                        loading="lazy"
                      />
                    )}
                    <CardContent className="p-4">
                      <h2 className="text-lg font-semibold mb-2 line-clamp-2 hover:text-primary transition-colors">
                        {post.title}
                      </h2>
                      {post.excerpt && (
                        <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                          {post.excerpt}
                        </p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(post.published_at), 'MMM d, yyyy')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {post.views_count}
                        </span>
                        {post.reading_time_minutes && (
                          <span>{post.reading_time_minutes} min read</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default BlogCategory;
