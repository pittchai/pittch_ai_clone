import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { Search, Clock, Loader2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import Logo from '@/components/Logo';

interface BlogAuthor {
  id: string;
  name: string;
  avatar_url: string | null;
  slug: string;
}

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  featured_image_url: string | null;
  published_at: string;
  reading_time_minutes: number | null;
  author: BlogAuthor | null;
  categories?: { name: string; slug: string }[];
}

const Blog = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const categorySlug = searchParams.get('category');
  
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchPosts();
  }, [categorySlug]);

  const fetchPosts = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('blog_posts')
        .select(`
          id, title, slug, excerpt, featured_image_url, published_at, reading_time_minutes,
          blog_authors(id, name, avatar_url, slug),
          blog_post_categories(blog_categories(name, slug))
        `)
        .eq('status', 'published')
        .order('published_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      let postsData = (data || []).map((post: any) => ({
        ...post,
        author: post.blog_authors || null,
        categories: post.blog_post_categories?.map((pc: any) => pc.blog_categories) || [],
      }));

      if (categorySlug) {
        postsData = postsData.filter((post: BlogPost) =>
          post.categories?.some(cat => cat.slug === categorySlug)
        );
      }

      setPosts(postsData);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredPosts = posts.filter(post =>
    post.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getReadingTime = (minutes: number | null) => {
    return minutes || 5;
  };

  return (
    <>
      <Helmet>
        <title>Blog | Pittch - UGC Creator Tips & Insights</title>
        <meta name="description" content="Expert tips, strategies, and insights for UGC creators. Learn how to land brand deals, negotiate rates, and grow your creator business." />
        <meta property="og:title" content="Blog | Pittch" />
        <meta property="og:description" content="Expert tips and insights for UGC creators." />
        <meta property="og:type" content="website" />
        <link rel="canonical" href="https://pittch.com/blog" />
      </Helmet>

      <div className="min-h-screen bg-[#FAF9F7]">
        {/* Navigation */}
        <nav className="bg-white border-b border-gray-100">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <Link to="/">
              <Logo />
            </Link>
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                onClick={() => navigate('/auth')}
                className="text-gray-600 hover:text-gray-900"
              >
                Log In
              </Button>
              <Button 
                onClick={() => navigate('/auth')}
                className="bg-primary hover:bg-primary/90"
              >
                Sign Up
              </Button>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <header className="py-16 text-center">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Pittch Blog
            </h1>
            <p className="text-lg text-gray-600 max-w-xl mx-auto">
              Expert tips, strategies, and insights for creators looking to land brand deals faster and grow their business.
            </p>
          </div>
        </header>

        {/* Main Content */}
        <main className="container mx-auto px-4 pb-16">
          {/* Search */}
          <div className="max-w-md mx-auto mb-12">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 h-12 bg-white border-gray-200 rounded-full shadow-sm"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              No posts found
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPosts.map(post => (
                <Link key={post.id} to={`/blog/${post.slug}`} className="group">
                  <Card className="overflow-hidden hover:shadow-lg transition-all duration-300 bg-white border-0 shadow-sm h-full">
                    {/* Featured Image */}
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      {post.featured_image_url ? (
                        <img
                          src={post.featured_image_url}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                          <span className="text-4xl font-bold text-primary/30">P</span>
                        </div>
                      )}
                    </div>
                    
                    <CardContent className="p-5">
                      {/* Title */}
                      <h2 className="text-lg font-bold text-gray-900 group-hover:text-primary transition-colors mb-2 line-clamp-2">
                        {post.title}
                      </h2>
                      
                      {/* Excerpt */}
                      <p className="text-gray-600 text-sm line-clamp-2 mb-4">
                        {post.excerpt}
                      </p>
                      
                      {/* Author & Reading Time */}
                      <div className="flex items-center justify-between text-sm text-gray-500">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-7 w-7">
                            {post.author?.avatar_url ? (
                              <AvatarImage src={post.author.avatar_url} alt={post.author.name} />
                            ) : null}
                            <AvatarFallback className="bg-primary/10 text-primary text-xs">
                              {post.author ? getInitials(post.author.name) : 'P'}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-gray-700">
                            {post.author?.name || 'Pittch Team'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-500">
                          <Clock className="h-4 w-4" />
                          <span>{getReadingTime(post.reading_time_minutes)} min read</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  );
};

export default Blog;
