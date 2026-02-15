import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Calendar, Eye, ArrowLeft, MessageSquare, Send, Loader2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import RelatedPosts from '@/components/blog/RelatedPosts';
import SocialShareButtons from '@/components/blog/SocialShareButtons';
import DOMPurify from 'dompurify';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  featured_image_url: string | null;
  meta_title: string | null;
  meta_description: string | null;
  meta_keywords: string[] | null;
  published_at: string;
  views_count: number;
  categories?: { name: string; slug: string }[];
}

interface Comment {
  id: string;
  author_name: string;
  content: string;
  created_at: string;
}

const BlogPost = () => {
  const { slug } = useParams();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [commentForm, setCommentForm] = useState({ name: '', email: '', content: '' });

  useEffect(() => {
    if (slug) {
      fetchPost();
      fetchComments();
    }
  }, [slug]);

  const fetchPost = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('blog_posts')
        .select(`
          *,
          blog_post_categories(blog_categories(name, slug))
        `)
        .eq('slug', slug)
        .eq('status', 'published')
        .single();

      if (error) throw error;

      const postData = {
        ...data,
        categories: data.blog_post_categories?.map((pc: any) => pc.blog_categories) || [],
      };
      setPost(postData);

      // Increment view count
      await supabase
        .from('blog_posts')
        .update({ views_count: (data.views_count || 0) + 1 })
        .eq('id', data.id);
    } catch (error) {
      console.error('Error fetching post:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchComments = async () => {
    const { data } = await supabase
      .from('blog_comments')
      .select('id, author_name, content, created_at')
      .eq('post_id', slug)
      .eq('is_approved', true)
      .order('created_at', { ascending: true });
    
    // Actually need post_id, let me fix this after fetching post
  };

  const fetchCommentsForPost = async (postId: string) => {
    const { data } = await supabase
      .from('blog_comments')
      .select('id, author_name, content, created_at')
      .eq('post_id', postId)
      .eq('is_approved', true)
      .order('created_at', { ascending: true });
    
    if (data) setComments(data);
  };

  useEffect(() => {
    if (post?.id) {
      fetchCommentsForPost(post.id);
    }
  }, [post?.id]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!commentForm.name.trim() || !commentForm.email.trim() || !commentForm.content.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    if (!post) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('blog_comments')
        .insert({
          post_id: post.id,
          author_name: commentForm.name,
          author_email: commentForm.email,
          content: commentForm.content,
          is_approved: false,
        });

      if (error) throw error;

      toast.success('Comment submitted for moderation');
      setCommentForm({ name: '', email: '', content: '' });
    } catch (error) {
      console.error('Error submitting comment:', error);
      toast.error('Failed to submit comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold mb-4">Post not found</h1>
        <Link to="/blog">
          <Button>Back to Blog</Button>
        </Link>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": post.meta_description || post.excerpt,
    "image": post.featured_image_url,
    "datePublished": post.published_at,
    "author": {
      "@type": "Organization",
      "name": "Pittch"
    },
    "publisher": {
      "@type": "Organization",
      "name": "Pittch",
      "logo": {
        "@type": "ImageObject",
        "url": "https://pittch.com/pittch-logo.png"
      }
    }
  };

  return (
    <>
      <Helmet>
        <title>{post.meta_title || post.title} | Pittch Blog</title>
        <meta name="description" content={post.meta_description || post.excerpt || ''} />
        <meta name="keywords" content={post.meta_keywords?.join(', ') || ''} />
        <meta property="og:title" content={post.meta_title || post.title} />
        <meta property="og:description" content={post.meta_description || post.excerpt || ''} />
        <meta property="og:type" content="article" />
        <meta property="og:image" content={post.featured_image_url || ''} />
        <link rel="canonical" href={`https://pittch.com/blog/${post.slug}`} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <div className="min-h-screen bg-white">
        <article className="container mx-auto px-4 py-12 max-w-4xl">
          <Link to="/blog" className="inline-flex items-center gap-2 text-primary hover:underline mb-8">
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>

          {post.featured_image_url && (
            <img
              src={post.featured_image_url}
              alt={post.title}
              className="w-full h-64 md:h-96 object-cover rounded-xl mb-8"
            />
          )}

          <div className="flex flex-wrap gap-2 mb-4">
            {post.categories?.map(cat => (
              <Link key={cat.slug} to={`/blog?category=${cat.slug}`}>
                <Badge variant="secondary">{cat.name}</Badge>
              </Link>
            ))}
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-4">
            {post.title}
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-4 text-gray-500">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {format(new Date(post.published_at), 'MMMM d, yyyy')}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-4 w-4" />
                {post.views_count} views
              </span>
            </div>
            <SocialShareButtons 
              url={`https://pittch.com/blog/${post.slug}`}
              title={post.title}
              description={post.excerpt || undefined}
            />
          </div>

          <div 
            className="prose prose-lg max-w-none mb-12"
            dangerouslySetInnerHTML={{ 
              __html: DOMPurify.sanitize(post.content, {
                ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'code', 'pre', 'span', 'div', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'iframe'],
                ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'target', 'rel', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen'],
                ALLOW_DATA_ATTR: false
              })
            }}
          />

          {/* Comments Section */}
          <section className="border-t pt-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <MessageSquare className="h-6 w-6" />
              Comments ({comments.length})
            </h2>

            {comments.length > 0 && (
              <div className="space-y-6 mb-8">
                {comments.map(comment => (
                  <Card key={comment.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold">{comment.author_name}</span>
                        <span className="text-sm text-gray-500">
                          {format(new Date(comment.created_at), 'MMM d, yyyy')}
                        </span>
                      </div>
                      <p className="text-gray-700">{comment.content}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            <Card>
              <CardContent className="p-6">
                <h3 className="font-semibold mb-4">Leave a Comment</h3>
                <form onSubmit={handleSubmitComment} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={commentForm.name}
                        onChange={(e) => setCommentForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Your name"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={commentForm.email}
                        onChange={(e) => setCommentForm(prev => ({ ...prev, email: e.target.value }))}
                        placeholder="your@email.com"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="comment">Comment</Label>
                    <Textarea
                      id="comment"
                      value={commentForm.content}
                      onChange={(e) => setCommentForm(prev => ({ ...prev, content: e.target.value }))}
                      placeholder="Write your comment..."
                      rows={4}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={isSubmitting}>
                    <Send className="h-4 w-4 mr-2" />
                    {isSubmitting ? 'Submitting...' : 'Submit Comment'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </section>

          {/* Related Posts Section */}
          <RelatedPosts 
            currentPostId={post.id} 
            categoryIds={post.categories?.map(c => c.slug) || []} 
          />
        </article>
      </div>
    </>
  );
};

export default BlogPost;
