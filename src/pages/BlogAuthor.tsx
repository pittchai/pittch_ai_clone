import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { Calendar, Eye, ArrowLeft, Loader2, Globe, Twitter, Linkedin, Instagram } from 'lucide-react';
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

interface BlogAuthor {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  avatar_url: string | null;
  website: string | null;
  twitter: string | null;
  linkedin: string | null;
  instagram: string | null;
}

const BlogAuthor = () => {
  const { slug } = useParams();
  const [author, setAuthor] = useState<BlogAuthor | null>(null);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (slug) {
      fetchAuthorAndPosts();
    }
  }, [slug]);

  const fetchAuthorAndPosts = async () => {
    setIsLoading(true);
    try {
      // Fetch author info
      const { data: authorData, error: authorError } = await supabase
        .from('blog_authors')
        .select('*')
        .eq('slug', slug)
        .single();

      if (authorError) throw authorError;
      setAuthor(authorData);

      // Fetch posts by this author
      const { data: postsData, error: postsError } = await supabase
        .from('blog_posts')
        .select('id, title, slug, excerpt, featured_image_url, published_at, views_count, reading_time_minutes')
        .eq('status', 'published')
        .eq('author_id', authorData.id)
        .order('published_at', { ascending: false });

      if (postsError) throw postsError;
      setPosts(postsData || []);
    } catch (error) {
      console.error('Error fetching author:', error);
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

  if (!author) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold mb-4">Author not found</h1>
        <Link to="/blog">
          <Button>Back to Blog</Button>
        </Link>
      </div>
    );
  }

  // Author schema markup
  const authorJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "name": author.name,
    "image": author.avatar_url,
    "description": author.bio,
    "url": `https://pittch.com/blog/author/${author.slug}`,
    ...(author.website && { "sameAs": [author.website] }),
  };

  return (
    <>
      <Helmet>
        <title>{author.name} - Pittch Blog</title>
        <meta name="description" content={author.bio || `Articles by ${author.name}`} />
        <meta property="og:title" content={`${author.name} - Pittch Blog`} />
        <meta property="og:description" content={author.bio || `Articles by ${author.name}`} />
        {author.avatar_url && <meta property="og:image" content={author.avatar_url} />}
        <link rel="canonical" href={`https://pittch.com/blog/author/${author.slug}`} />
        <script type="application/ld+json">{JSON.stringify(authorJsonLd)}</script>
      </Helmet>

      <div className="min-h-screen bg-white">
        <div className="container mx-auto px-4 py-12 max-w-6xl">
          <Breadcrumbs
            items={[
              { label: 'Blog', href: '/blog' },
              { label: author.name }
            ]}
            className="mb-6"
          />

          {/* Author Profile */}
          <Card className="mb-8">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-start gap-6">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={author.avatar_url || undefined} />
                  <AvatarFallback className="text-2xl">{author.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">{author.name}</h1>
                  {author.bio && (
                    <p className="text-gray-600 mb-4">{author.bio}</p>
                  )}
                  <div className="flex items-center gap-4">
                    {author.website && (
                      <a
                        href={author.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        <Globe className="h-5 w-5" />
                      </a>
                    )}
                    {author.twitter && (
                      <a
                        href={`https://twitter.com/${author.twitter.replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        <Twitter className="h-5 w-5" />
                      </a>
                    )}
                    {author.linkedin && (
                      <a
                        href={`https://linkedin.com/in/${author.linkedin}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        <Linkedin className="h-5 w-5" />
                      </a>
                    )}
                    {author.instagram && (
                      <a
                        href={`https://instagram.com/${author.instagram.replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        <Instagram className="h-5 w-5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <h2 className="text-xl font-semibold mb-6">
            Articles by {author.name} ({posts.length})
          </h2>

          {posts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No articles by this author yet.</p>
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
                      <h3 className="text-lg font-semibold mb-2 line-clamp-2 hover:text-primary transition-colors">
                        {post.title}
                      </h3>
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

export default BlogAuthor;
