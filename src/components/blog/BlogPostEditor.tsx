import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { CalendarIcon, Save, Send, Clock, X, ImageIcon, Loader2, Plus, User, Upload, AlertTriangle } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import RichTextEditor from './RichTextEditor';
import SEOChecklist from './SEOChecklist';
import FAQSchemaBuilder from './FAQSchemaBuilder';
import { cn } from '@/lib/utils';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface Tag {
  id: string;
  name: string;
  slug: string;
}

interface Author {
  id: string;
  name: string;
  avatar_url: string | null;
}

interface FAQItem {
  question: string;
  answer: string;
}

interface BlogPost {
  id?: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  featured_image_url: string;
  status: 'draft' | 'scheduled' | 'published';
  meta_title: string;
  meta_description: string;
  meta_keywords: string[];
  scheduled_for: Date | null;
  published_at: Date | null;
  author_id: string | null;
  target_keyword: string;
  secondary_keywords: string[];
  meta_robots: string;
  og_title: string;
  og_description: string;
  og_image_url: string;
  twitter_card: string;
  canonical_url: string;
  enable_comments: boolean;
  faq_schema: FAQItem[];
  schema_type: string;
  robots_index: boolean | null;
  robots_follow: boolean | null;
}

interface BlogPostEditorProps {
  postId?: string;
  onSave?: () => void;
  onCancel?: () => void;
}

const META_ROBOTS_OPTIONS = [
  { value: 'index,follow', label: 'Index, Follow (default)' },
  { value: 'noindex,follow', label: 'No Index, Follow' },
  { value: 'index,nofollow', label: 'Index, No Follow' },
  { value: 'noindex,nofollow', label: 'No Index, No Follow' },
];

const BlogPostEditor = ({ postId, onSave, onCancel }: BlogPostEditorProps) => {
  const [post, setPost] = useState<BlogPost>({
    title: '',
    slug: '',
    content: '',
    excerpt: '',
    featured_image_url: '',
    status: 'draft',
    meta_title: '',
    meta_description: '',
    meta_keywords: [],
    scheduled_for: null,
    published_at: null,
    author_id: null,
    target_keyword: '',
    secondary_keywords: [],
    meta_robots: 'index,follow',
    og_title: '',
    og_description: '',
    og_image_url: '',
    twitter_card: 'summary_large_image',
    canonical_url: '',
    enable_comments: true,
    faq_schema: [],
    schema_type: 'BlogPosting',
    robots_index: null,
    robots_follow: null,
  });
  const [originalSlug, setOriginalSlug] = useState<string | null>(null);
  const [secondaryKeywordInput, setSecondaryKeywordInput] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isCreatingAuthor, setIsCreatingAuthor] = useState(false);
  const [newAuthorName, setNewAuthorName] = useState('');
  const [newAuthorAvatarUrl, setNewAuthorAvatarUrl] = useState('');
  const [isUploadingAuthorAvatar, setIsUploadingAuthorAvatar] = useState(false);
  const [isAuthorDialogOpen, setIsAuthorDialogOpen] = useState(false);
  const [isCreatingTag, setIsCreatingTag] = useState(false);

  useEffect(() => {
    fetchCategories();
    fetchTags();
    fetchAuthors();
    if (postId) {
      fetchPost();
    }
  }, [postId]);

  const fetchCategories = async () => {
    const { data, error } = await supabase
      .from('blog_categories')
      .select('id, name, slug')
      .order('display_order');
    
    if (!error && data) {
      setCategories(data);
    }
  };

  const fetchTags = async () => {
    const { data, error } = await supabase
      .from('blog_tags')
      .select('id, name, slug')
      .order('name');
    
    if (!error && data) {
      setTags(data);
    }
  };

  const fetchAuthors = async () => {
    const { data, error } = await supabase
      .from('blog_authors')
      .select('id, name, avatar_url')
      .order('name');
    
    if (!error && data) {
      setAuthors(data);
    }
  };

  const fetchPost = async () => {
    if (!postId) return;
    
    setIsLoading(true);
    try {
      const { data: postData, error: postError } = await supabase
        .from('blog_posts')
        .select('*')
        .eq('id', postId)
        .single();

      if (postError) throw postError;

      if (postData) {
        // Parse faq_schema from JSON if present
        let faqSchema: FAQItem[] = [];
        if (postData.faq_schema) {
          try {
            const parsed = postData.faq_schema as { mainEntity?: { name: string; acceptedAnswer?: { text: string } }[] };
            if (parsed.mainEntity && Array.isArray(parsed.mainEntity)) {
              faqSchema = parsed.mainEntity.map(item => ({
                question: item.name || '',
                answer: item.acceptedAnswer?.text || ''
              }));
            }
          } catch {
            faqSchema = [];
          }
        }

        setPost({
          id: postData.id,
          title: postData.title,
          slug: postData.slug,
          content: postData.content,
          excerpt: postData.excerpt || '',
          featured_image_url: postData.featured_image_url || '',
          status: postData.status as 'draft' | 'scheduled' | 'published',
          meta_title: postData.meta_title || '',
          meta_description: postData.meta_description || '',
          meta_keywords: postData.meta_keywords || [],
          scheduled_for: postData.scheduled_for ? new Date(postData.scheduled_for) : null,
          published_at: postData.published_at ? new Date(postData.published_at) : null,
          author_id: postData.author_id || null,
          target_keyword: postData.target_keyword || '',
          secondary_keywords: postData.secondary_keywords || [],
          meta_robots: postData.meta_robots || 'index,follow',
          og_title: postData.og_title || '',
          og_description: postData.og_description || '',
          og_image_url: postData.og_image_url || '',
          twitter_card: postData.twitter_card || 'summary_large_image',
          canonical_url: postData.canonical_url || '',
          enable_comments: postData.enable_comments ?? true,
          faq_schema: faqSchema,
          schema_type: postData.schema_type || 'BlogPosting',
          robots_index: postData.robots_index ?? null,
          robots_follow: postData.robots_follow ?? null,
        });
        setOriginalSlug(postData.slug);
      }

      // Fetch categories for this post
      const { data: catData } = await supabase
        .from('blog_post_categories')
        .select('category_id')
        .eq('post_id', postId);

      if (catData) {
        setSelectedCategories(catData.map(c => c.category_id));
      }

      // Fetch tags for this post
      const { data: tagData } = await supabase
        .from('blog_post_tags')
        .select('tag_id')
        .eq('post_id', postId);

      if (tagData) {
        setSelectedTags(tagData.map(t => t.tag_id));
      }
    } catch (error) {
      console.error('Error fetching post:', error);
      toast.error('Failed to load post');
    } finally {
      setIsLoading(false);
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  };

  const handleTitleChange = (title: string) => {
    setPost(prev => ({
      ...prev,
      title,
      slug: prev.slug || generateSlug(title),
      meta_title: prev.meta_title || title,
    }));
  };

  const handleFeaturedImageUpload = async (file: File) => {
    setIsUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `featured/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('blog-images')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('blog-images')
        .getPublicUrl(fileName);

      setPost(prev => ({ ...prev, featured_image_url: publicUrl }));
      toast.success('Featured image uploaded');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('Failed to upload image');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const addKeyword = () => {
    if (keywordInput.trim() && !post.meta_keywords.includes(keywordInput.trim())) {
      setPost(prev => ({
        ...prev,
        meta_keywords: [...prev.meta_keywords, keywordInput.trim()],
      }));
      setKeywordInput('');
    }
  };

  const removeKeyword = (keyword: string) => {
    setPost(prev => ({
      ...prev,
      meta_keywords: prev.meta_keywords.filter(k => k !== keyword),
    }));
  };

  const toggleCategory = (categoryId: string) => {
    setSelectedCategories(prev => 
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags(prev => 
      prev.includes(tagId)
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    );
  };

  const createTag = async () => {
    if (!newTagInput.trim()) return;
    
    setIsCreatingTag(true);
    try {
      const slug = newTagInput.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      
      const { data, error } = await supabase
        .from('blog_tags')
        .insert([{ name: newTagInput.trim(), slug }])
        .select('id, name, slug')
        .single();

      if (error) throw error;

      setTags(prev => [...prev, data]);
      setSelectedTags(prev => [...prev, data.id]);
      setNewTagInput('');
      toast.success('Tag created');
    } catch (error: any) {
      console.error('Error creating tag:', error);
      toast.error(error.message || 'Failed to create tag');
    } finally {
      setIsCreatingTag(false);
    }
  };

  const handleAuthorAvatarUpload = async (file: File) => {
    setIsUploadingAuthorAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `authors/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('blog-images')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('blog-images')
        .getPublicUrl(fileName);

      setNewAuthorAvatarUrl(publicUrl);
      toast.success('Avatar uploaded');
    } catch (error) {
      console.error('Error uploading avatar:', error);
      toast.error('Failed to upload avatar');
    } finally {
      setIsUploadingAuthorAvatar(false);
    }
  };

  const createAuthor = async () => {
    if (!newAuthorName.trim()) return;
    
    setIsCreatingAuthor(true);
    try {
      const slug = newAuthorName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      
      const { data, error } = await supabase
        .from('blog_authors')
        .insert([{ 
          name: newAuthorName.trim(), 
          slug,
          avatar_url: newAuthorAvatarUrl || null 
        }])
        .select('id, name, avatar_url')
        .single();

      if (error) throw error;

      setAuthors(prev => [...prev, data]);
      setPost(prev => ({ ...prev, author_id: data.id }));
      setNewAuthorName('');
      setNewAuthorAvatarUrl('');
      setIsAuthorDialogOpen(false);
      toast.success('Author created');
    } catch (error: any) {
      console.error('Error creating author:', error);
      toast.error(error.message || 'Failed to create author');
    } finally {
      setIsCreatingAuthor(false);
    }
  };

  const savePost = async (publishNow = false, scheduleDate?: Date) => {
    if (!post.title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    if (!post.content.trim()) {
      toast.error('Please add some content');
      return;
    }

    setIsSaving(true);
    try {
      const status: 'draft' | 'scheduled' | 'published' = publishNow ? 'published' : (scheduleDate ? 'scheduled' : 'draft');
      const newSlug = post.slug || generateSlug(post.title);
      
      // Build FAQ schema JSON-LD if FAQs exist
      let faqSchemaJson = null;
      if (post.faq_schema.length > 0 && post.faq_schema.some(f => f.question && f.answer)) {
        faqSchemaJson = {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": post.faq_schema
            .filter(f => f.question && f.answer)
            .map(f => ({
              "@type": "Question",
              "name": f.question,
              "acceptedAnswer": {
                "@type": "Answer",
                "text": f.answer
              }
            }))
        };
      }
      
      const postData = {
        title: post.title,
        slug: newSlug,
        content: post.content,
        excerpt: post.excerpt || post.content.replace(/<[^>]*>/g, '').substring(0, 160),
        featured_image_url: post.featured_image_url || null,
        meta_title: post.meta_title || post.title,
        meta_description: post.meta_description || post.excerpt || post.content.replace(/<[^>]*>/g, '').substring(0, 160),
        meta_keywords: post.meta_keywords,
        status,
        scheduled_for: scheduleDate ? scheduleDate.toISOString() : null,
        published_at: publishNow ? new Date().toISOString() : post.published_at?.toISOString() || null,
        author_id: post.author_id || null,
        target_keyword: post.target_keyword || null,
        secondary_keywords: post.secondary_keywords || [],
        meta_robots: post.meta_robots || 'index,follow',
        og_title: post.og_title || null,
        og_description: post.og_description || null,
        og_image_url: post.og_image_url || post.featured_image_url || null,
        twitter_card: post.twitter_card || 'summary_large_image',
        canonical_url: post.canonical_url || null,
        enable_comments: post.enable_comments,
        faq_schema: faqSchemaJson,
        schema_type: post.schema_type || 'BlogPosting',
        robots_index: post.robots_index,
        robots_follow: post.robots_follow,
      };

      let savedPostId = postId;

      if (postId) {
        // Check if slug changed on a published post - create redirect
        if (originalSlug && originalSlug !== newSlug && post.status === 'published') {
          await supabase
            .from('blog_redirects')
            .upsert({
              from_path: `/blog/${originalSlug}`,
              to_path: `/blog/${newSlug}`,
              status_code: 301
            }, { onConflict: 'from_path' });
          toast.info('Redirect created for old URL');
        }
        
        const { error } = await supabase
          .from('blog_posts')
          .update(postData)
          .eq('id', postId);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('blog_posts')
          .insert([postData])
          .select('id')
          .single();

        if (error) throw error;
        savedPostId = data.id;
      }

      // Update categories
      if (savedPostId) {
        await supabase
          .from('blog_post_categories')
          .delete()
          .eq('post_id', savedPostId);

        if (selectedCategories.length > 0) {
          await supabase
            .from('blog_post_categories')
            .insert(selectedCategories.map(catId => ({
              post_id: savedPostId,
              category_id: catId,
            })));
        }

        // Update tags
        await supabase
          .from('blog_post_tags')
          .delete()
          .eq('post_id', savedPostId);

        if (selectedTags.length > 0) {
          await supabase
            .from('blog_post_tags')
            .insert(selectedTags.map(tagId => ({
              post_id: savedPostId,
              tag_id: tagId,
            })));
        }
      }

      toast.success(publishNow ? 'Post published!' : (scheduleDate ? 'Post scheduled!' : 'Post saved as draft'));
      onSave?.();
    } catch (error: any) {
      console.error('Error saving post:', error);
      toast.error(error.message || 'Failed to save post');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{postId ? 'Edit Post' : 'New Post'}</h2>
        <div className="flex items-center gap-2">
          {onCancel && (
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button variant="outline" onClick={() => savePost(false)} disabled={isSaving}>
            <Save className="h-4 w-4 mr-2" />
            Save Draft
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" disabled={isSaving}>
                <Clock className="h-4 w-4 mr-2" />
                Schedule
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={post.scheduled_for || undefined}
                onSelect={(date) => date && savePost(false, date)}
                disabled={(date) => date < new Date()}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <Button onClick={() => savePost(true)} disabled={isSaving}>
            <Send className="h-4 w-4 mr-2" />
            Publish Now
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={post.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Enter post title..."
                  className="text-lg font-semibold"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="slug">Slug</Label>
                <Input
                  id="slug"
                  value={post.slug}
                  onChange={(e) => setPost(prev => ({ ...prev, slug: e.target.value }))}
                  placeholder="post-url-slug"
                />
              </div>

              <div className="space-y-2">
                <Label>Content</Label>
                <RichTextEditor
                  content={post.content}
                  onChange={(content) => setPost(prev => ({ ...prev, content }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="excerpt">Excerpt</Label>
                <Textarea
                  id="excerpt"
                  value={post.excerpt}
                  onChange={(e) => setPost(prev => ({ ...prev, excerpt: e.target.value }))}
                  placeholder="Brief summary of the post..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* SEO Checklist */}
          <SEOChecklist
            title={post.title}
            metaTitle={post.meta_title}
            metaDescription={post.meta_description}
            targetKeyword={post.target_keyword}
            content={post.content}
            excerpt={post.excerpt}
            featuredImageUrl={post.featured_image_url}
            slug={post.slug}
          />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Author */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Author</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Select
                  value={post.author_id || ''}
                  onValueChange={(value) => setPost(prev => ({ ...prev, author_id: value || null }))}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select author" />
                  </SelectTrigger>
                  <SelectContent>
                    {authors.map(author => (
                      <SelectItem key={author.id} value={author.id}>
                        <div className="flex items-center gap-2">
                          {author.avatar_url && (
                            <img src={author.avatar_url} alt="" className="w-5 h-5 rounded-full" />
                          )}
                          {author.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Dialog open={isAuthorDialogOpen} onOpenChange={setIsAuthorDialogOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" size="icon">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add New Author</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      {/* Avatar Upload */}
                      <div className="space-y-2">
                        <Label>Author Avatar</Label>
                        <div className="flex items-center gap-4">
                          <Avatar className="h-16 w-16">
                            {newAuthorAvatarUrl ? (
                              <AvatarImage src={newAuthorAvatarUrl} alt="Author avatar" />
                            ) : null}
                            <AvatarFallback className="bg-muted">
                              <User className="h-6 w-6 text-muted-foreground" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <label className="flex items-center justify-center gap-2 h-10 px-4 border border-dashed rounded-md cursor-pointer hover:bg-muted/50 transition-colors">
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleAuthorAvatarUpload(file);
                                }}
                                disabled={isUploadingAuthorAvatar}
                              />
                              {isUploadingAuthorAvatar ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <>
                                  <Upload className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-sm text-muted-foreground">Upload avatar</span>
                                </>
                              )}
                            </label>
                            {newAuthorAvatarUrl && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="mt-1 h-auto py-1 px-2 text-xs text-destructive hover:text-destructive"
                                onClick={() => setNewAuthorAvatarUrl('')}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="author-name">Author Name</Label>
                        <Input
                          id="author-name"
                          value={newAuthorName}
                          onChange={(e) => setNewAuthorName(e.target.value)}
                          placeholder="Enter author name"
                          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), createAuthor())}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => {
                          setIsAuthorDialogOpen(false);
                          setNewAuthorName('');
                          setNewAuthorAvatarUrl('');
                        }}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={createAuthor} 
                          disabled={isCreatingAuthor || !newAuthorName.trim()}
                        >
                          {isCreatingAuthor ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : null}
                          Add Author
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              {authors.length === 0 && (
                <p className="text-xs text-muted-foreground">No authors yet. Click + to add one.</p>
              )}
            </CardContent>
          </Card>

          {/* Featured Image */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Featured Image</CardTitle>
            </CardHeader>
            <CardContent>
              {post.featured_image_url ? (
                <div className="relative">
                  <img
                    src={post.featured_image_url}
                    alt="Featured"
                    className="w-full h-40 object-cover rounded-lg"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6"
                    onClick={() => setPost(prev => ({ ...prev, featured_image_url: '' }))}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFeaturedImageUpload(file);
                    }}
                    disabled={isUploadingImage}
                  />
                  {isUploadingImage ? (
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  ) : (
                    <>
                      <ImageIcon className="h-8 w-8 text-muted-foreground mb-2" />
                      <span className="text-sm text-muted-foreground">Upload image</span>
                    </>
                  )}
                </label>
              )}
            </CardContent>
          </Card>

          {/* Categories */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => (
                  <Badge
                    key={cat.id}
                    variant={selectedCategories.includes(cat.id) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => toggleCategory(cat.id)}
                  >
                    {cat.name}
                  </Badge>
                ))}
              </div>
              {categories.length === 0 && (
                <p className="text-sm text-muted-foreground">No categories yet</p>
              )}
            </CardContent>
          </Card>

          {/* Tags */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Tags</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <Badge
                    key={tag.id}
                    variant={selectedTags.includes(tag.id) ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => toggleTag(tag.id)}
                  >
                    {tag.name}
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  placeholder="Create new tag"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), createTag())}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={createTag}
                  disabled={isCreatingTag || !newTagInput.trim()}
                >
                  {isCreatingTag ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* SEO Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">SEO Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="targetKeyword">Primary Keyword</Label>
                <Input
                  id="targetKeyword"
                  value={post.target_keyword}
                  onChange={(e) => setPost(prev => ({ ...prev, target_keyword: e.target.value }))}
                  placeholder="Main keyword to rank for"
                />
              </div>

              <div className="space-y-2">
                <Label>Secondary Keywords</Label>
                <div className="flex gap-2">
                  <Input
                    value={secondaryKeywordInput}
                    onChange={(e) => setSecondaryKeywordInput(e.target.value)}
                    placeholder="Add secondary keyword"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (secondaryKeywordInput.trim() && !post.secondary_keywords.includes(secondaryKeywordInput.trim())) {
                          setPost(prev => ({ ...prev, secondary_keywords: [...prev.secondary_keywords, secondaryKeywordInput.trim()] }));
                          setSecondaryKeywordInput('');
                        }
                      }
                    }}
                  />
                  <Button type="button" variant="outline" onClick={() => {
                    if (secondaryKeywordInput.trim() && !post.secondary_keywords.includes(secondaryKeywordInput.trim())) {
                      setPost(prev => ({ ...prev, secondary_keywords: [...prev.secondary_keywords, secondaryKeywordInput.trim()] }));
                      setSecondaryKeywordInput('');
                    }
                  }}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {post.secondary_keywords.map(keyword => (
                    <Badge key={keyword} variant="secondary" className="gap-1">
                      {keyword}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => setPost(prev => ({ ...prev, secondary_keywords: prev.secondary_keywords.filter(k => k !== keyword) }))}
                      />
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="metaTitle">Meta Title</Label>
                <Input
                  id="metaTitle"
                  value={post.meta_title}
                  onChange={(e) => setPost(prev => ({ ...prev, meta_title: e.target.value }))}
                  placeholder="SEO title (50-60 chars)"
                />
                <p className={cn(
                  "text-xs",
                  post.meta_title.length >= 50 && post.meta_title.length <= 60 
                    ? "text-green-600" 
                    : post.meta_title.length > 60 
                      ? "text-destructive" 
                      : "text-muted-foreground"
                )}>
                  {post.meta_title.length}/60 {post.meta_title.length >= 50 && post.meta_title.length <= 60 && '✓'}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="metaDescription">Meta Description</Label>
                <Textarea
                  id="metaDescription"
                  value={post.meta_description}
                  onChange={(e) => setPost(prev => ({ ...prev, meta_description: e.target.value }))}
                  placeholder="SEO description (140-160 chars)"
                  rows={3}
                />
                <p className={cn(
                  "text-xs",
                  post.meta_description.length >= 140 && post.meta_description.length <= 160 
                    ? "text-green-600" 
                    : post.meta_description.length > 160 
                      ? "text-destructive" 
                      : "text-muted-foreground"
                )}>
                  {post.meta_description.length}/160 {post.meta_description.length >= 140 && post.meta_description.length <= 160 && '✓'}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="metaRobots">Meta Robots</Label>
                <Select
                  value={post.meta_robots}
                  onValueChange={(value) => setPost(prev => ({ ...prev, meta_robots: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {META_ROBOTS_OPTIONS.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Drafts are automatically noindex. Published posts inherit site defaults if not set.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="canonicalUrl">Canonical URL</Label>
                <Input
                  id="canonicalUrl"
                  value={post.canonical_url}
                  onChange={(e) => setPost(prev => ({ ...prev, canonical_url: e.target.value }))}
                  placeholder="https://... (leave empty for default)"
                />
              </div>

              <div className="space-y-2">
                <Label>Meta Keywords</Label>
                <div className="flex gap-2">
                  <Input
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    placeholder="Add keyword"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                  />
                  <Button type="button" variant="outline" onClick={addKeyword}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {post.meta_keywords.map(keyword => (
                    <Badge key={keyword} variant="secondary" className="gap-1">
                      {keyword}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => removeKeyword(keyword)}
                      />
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Open Graph Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Open Graph / Social</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ogTitle">OG Title</Label>
                <Input
                  id="ogTitle"
                  value={post.og_title}
                  onChange={(e) => setPost(prev => ({ ...prev, og_title: e.target.value }))}
                  placeholder="Social share title (defaults to meta title)"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ogDescription">OG Description</Label>
                <Textarea
                  id="ogDescription"
                  value={post.og_description}
                  onChange={(e) => setPost(prev => ({ ...prev, og_description: e.target.value }))}
                  placeholder="Social share description (defaults to meta description)"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ogImage">OG Image URL</Label>
                <Input
                  id="ogImage"
                  value={post.og_image_url}
                  onChange={(e) => setPost(prev => ({ ...prev, og_image_url: e.target.value }))}
                  placeholder="Social share image (defaults to featured image)"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="twitterCard">Twitter Card Type</Label>
                <Select
                  value={post.twitter_card}
                  onValueChange={(value) => setPost(prev => ({ ...prev, twitter_card: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="summary_large_image">Summary Large Image</SelectItem>
                    <SelectItem value="summary">Summary</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* FAQ Schema */}
          <FAQSchemaBuilder
            value={post.faq_schema}
            onChange={(faqs) => setPost(prev => ({ ...prev, faq_schema: faqs }))}
          />

          {/* Post Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Post Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="enableComments">Enable Comments</Label>
                <Switch
                  id="enableComments"
                  checked={post.enable_comments}
                  onCheckedChange={(checked) => setPost(prev => ({ ...prev, enable_comments: checked }))}
                />
              </div>

              {/* Slug change warning */}
              {originalSlug && post.slug !== originalSlug && post.status === 'published' && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Changing the slug on a published post will create a 301 redirect from the old URL.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BlogPostEditor;
