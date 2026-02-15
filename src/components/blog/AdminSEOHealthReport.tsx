import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { 
  Loader2, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  FileWarning,
  Image,
  Type,
  FileText,
  Link2,
  ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface SEOIssue {
  id: string;
  slug: string;
  title: string;
  issues: string[];
  severity: 'error' | 'warning' | 'info';
}

interface SEOStats {
  totalPosts: number;
  publishedPosts: number;
  postsWithIssues: number;
  missingMetaTitle: number;
  missingMetaDescription: number;
  missingOgImage: number;
  missingExcerpt: number;
  multipleH1: number;
  noCategory: number;
  longMetaTitle: number;
  shortMetaDescription: number;
}

interface PostData {
  id: string;
  title: string;
  slug: string;
  status: string;
  content: string;
  meta_title: string | null;
  meta_description: string | null;
  excerpt: string | null;
  featured_image_url: string | null;
  og_image_url: string | null;
  target_keyword: string | null;
  blog_post_categories?: { category_id: string }[];
}

const AdminSEOHealthReport = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<SEOStats | null>(null);
  const [issues, setIssues] = useState<SEOIssue[]>([]);
  const [orphanPosts, setOrphanPosts] = useState<PostData[]>([]);

  useEffect(() => {
    fetchSEOData();
  }, []);

  const fetchSEOData = async () => {
    setIsLoading(true);
    try {
      // Fetch all published posts with their categories
      const { data: posts, error } = await supabase
        .from('blog_posts')
        .select(`
          id, title, slug, status, content, 
          meta_title, meta_description, excerpt,
          featured_image_url, og_image_url, target_keyword,
          blog_post_categories(category_id)
        `)
        .eq('status', 'published');

      if (error) throw error;

      const postData = posts as PostData[];
      
      // Analyze each post for SEO issues
      const allIssues: SEOIssue[] = [];
      let missingMetaTitle = 0;
      let missingMetaDescription = 0;
      let missingOgImage = 0;
      let missingExcerpt = 0;
      let multipleH1 = 0;
      let noCategory = 0;
      let longMetaTitle = 0;
      let shortMetaDescription = 0;
      const orphans: PostData[] = [];

      postData?.forEach(post => {
        const postIssues: string[] = [];
        let severity: 'error' | 'warning' | 'info' = 'info';

        // Check meta title
        if (!post.meta_title) {
          postIssues.push('Missing meta title');
          missingMetaTitle++;
          severity = 'error';
        } else if (post.meta_title.length > 60) {
          postIssues.push('Meta title too long (>60 chars)');
          longMetaTitle++;
          if (severity === 'info') severity = 'warning';
        }

        // Check meta description
        if (!post.meta_description) {
          postIssues.push('Missing meta description');
          missingMetaDescription++;
          severity = 'error';
        } else if (post.meta_description.length < 120) {
          postIssues.push('Meta description too short (<120 chars)');
          shortMetaDescription++;
          if (severity === 'info') severity = 'warning';
        }

        // Check OG image
        if (!post.og_image_url && !post.featured_image_url) {
          postIssues.push('Missing OG/featured image');
          missingOgImage++;
          if (severity === 'info') severity = 'warning';
        }

        // Check excerpt
        if (!post.excerpt) {
          postIssues.push('Missing excerpt');
          missingExcerpt++;
          if (severity === 'info') severity = 'warning';
        }

        // Check for multiple H1s
        const h1Count = (post.content.match(/<h1[^>]*>/gi) || []).length;
        if (h1Count > 1) {
          postIssues.push(`Multiple H1 tags (${h1Count} found)`);
          multipleH1++;
          if (severity === 'info') severity = 'warning';
        }

        // Check for no category (orphan post)
        if (!post.blog_post_categories || post.blog_post_categories.length === 0) {
          postIssues.push('No category assigned');
          noCategory++;
          orphans.push(post);
          if (severity === 'info') severity = 'warning';
        }

        if (postIssues.length > 0) {
          allIssues.push({
            id: post.id,
            slug: post.slug,
            title: post.title,
            issues: postIssues,
            severity
          });
        }
      });

      // Sort issues by severity
      allIssues.sort((a, b) => {
        const severityOrder = { error: 0, warning: 1, info: 2 };
        return severityOrder[a.severity] - severityOrder[b.severity];
      });

      setIssues(allIssues);
      setOrphanPosts(orphans);
      setStats({
        totalPosts: postData?.length || 0,
        publishedPosts: postData?.length || 0,
        postsWithIssues: allIssues.length,
        missingMetaTitle,
        missingMetaDescription,
        missingOgImage,
        missingExcerpt,
        multipleH1,
        noCategory,
        longMetaTitle,
        shortMetaDescription
      });

    } catch (error) {
      console.error('Error fetching SEO data:', error);
      toast.error('Failed to load SEO report');
    } finally {
      setIsLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'error': return 'destructive';
      case 'warning': return 'secondary';
      default: return 'outline';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'error': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      default: return <CheckCircle2 className="h-4 w-4 text-green-500" />;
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
        <div>
          <h2 className="text-2xl font-bold">SEO Health Report</h2>
          <p className="text-muted-foreground">Identify and fix SEO issues across your blog posts</p>
        </div>
        <Button variant="outline" onClick={fetchSEOData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.publishedPosts}</div>
              <p className="text-sm text-muted-foreground">Published Posts</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-yellow-600">{stats.postsWithIssues}</div>
              <p className="text-sm text-muted-foreground">Posts with Issues</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-destructive">{stats.missingMetaTitle + stats.missingMetaDescription}</div>
              <p className="text-sm text-muted-foreground">Missing Meta Tags</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-orange-500">{stats.noCategory}</div>
              <p className="text-sm text-muted-foreground">Orphan Posts</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Issue Breakdown */}
      {stats && (
        <Card>
          <CardHeader>
            <CardTitle>Issue Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-destructive" />
                <span className="text-sm">{stats.missingMetaTitle} missing meta titles</span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-destructive" />
                <span className="text-sm">{stats.missingMetaDescription} missing meta descriptions</span>
              </div>
              <div className="flex items-center gap-2">
                <Image className="h-4 w-4 text-yellow-500" />
                <span className="text-sm">{stats.missingOgImage} missing images</span>
              </div>
              <div className="flex items-center gap-2">
                <FileWarning className="h-4 w-4 text-yellow-500" />
                <span className="text-sm">{stats.multipleH1} multiple H1s</span>
              </div>
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-orange-500" />
                <span className="text-sm">{stats.noCategory} uncategorized</span>
              </div>
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-yellow-500" />
                <span className="text-sm">{stats.longMetaTitle} long titles</span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-yellow-500" />
                <span className="text-sm">{stats.shortMetaDescription} short descriptions</span>
              </div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-yellow-500" />
                <span className="text-sm">{stats.missingExcerpt} missing excerpts</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Issues */}
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All Issues ({issues.length})</TabsTrigger>
          <TabsTrigger value="errors">Errors ({issues.filter(i => i.severity === 'error').length})</TabsTrigger>
          <TabsTrigger value="warnings">Warnings ({issues.filter(i => i.severity === 'warning').length})</TabsTrigger>
          <TabsTrigger value="orphans">Orphan Posts ({orphanPosts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <IssuesTable issues={issues} getSeverityIcon={getSeverityIcon} getSeverityColor={getSeverityColor} />
        </TabsContent>

        <TabsContent value="errors" className="mt-4">
          <IssuesTable 
            issues={issues.filter(i => i.severity === 'error')} 
            getSeverityIcon={getSeverityIcon} 
            getSeverityColor={getSeverityColor} 
          />
        </TabsContent>

        <TabsContent value="warnings" className="mt-4">
          <IssuesTable 
            issues={issues.filter(i => i.severity === 'warning')} 
            getSeverityIcon={getSeverityIcon} 
            getSeverityColor={getSeverityColor} 
          />
        </TabsContent>

        <TabsContent value="orphans" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Orphan Posts (No Category)</CardTitle>
              <CardDescription>
                These posts have no category assigned, making them harder to discover through navigation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {orphanPosts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  All posts have at least one category assigned!
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Slug</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orphanPosts.map(post => (
                      <TableRow key={post.id}>
                        <TableCell className="font-medium">{post.title}</TableCell>
                        <TableCell className="text-muted-foreground">/blog/{post.slug}</TableCell>
                        <TableCell>
                          <Link to={`/blog/${post.slug}`} target="_blank">
                            <Button variant="ghost" size="sm">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

interface IssuesTableProps {
  issues: SEOIssue[];
  getSeverityIcon: (severity: string) => React.ReactNode;
  getSeverityColor: (severity: string) => "destructive" | "secondary" | "outline" | "default";
}

const IssuesTable = ({ issues, getSeverityIcon, getSeverityColor }: IssuesTableProps) => {
  if (issues.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <p className="text-lg font-medium">No issues found!</p>
          <p className="text-sm text-muted-foreground">All posts meet SEO requirements.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">Status</TableHead>
              <TableHead>Post</TableHead>
              <TableHead>Issues</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {issues.map(issue => (
              <TableRow key={issue.id}>
                <TableCell>{getSeverityIcon(issue.severity)}</TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium">{issue.title}</p>
                    <p className="text-xs text-muted-foreground">/blog/{issue.slug}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {issue.issues.map((iss, idx) => (
                      <Badge key={idx} variant={getSeverityColor(issue.severity)} className="text-xs">
                        {iss}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Link to={`/blog/${issue.slug}`} target="_blank">
                    <Button variant="ghost" size="sm">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

export default AdminSEOHealthReport;
