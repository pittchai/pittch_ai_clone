import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Loader2, ArrowRight, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface BlogRedirect {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
  hits: number;
  created_at: string;
}

const AdminBlogRedirects = () => {
  const [redirects, setRedirects] = useState<BlogRedirect[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRedirect, setEditingRedirect] = useState<BlogRedirect | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    from_path: '',
    to_path: '',
    status_code: '301',
  });

  useEffect(() => {
    fetchRedirects();
  }, []);

  const fetchRedirects = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('blog_redirects')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRedirects(data || []);
    } catch (error) {
      console.error('Error fetching redirects:', error);
      toast.error('Failed to load redirects');
    } finally {
      setIsLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingRedirect(null);
    setFormData({
      from_path: '',
      to_path: '',
      status_code: '301',
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (redirect: BlogRedirect) => {
    setEditingRedirect(redirect);
    setFormData({
      from_path: redirect.from_path,
      to_path: redirect.to_path,
      status_code: redirect.status_code.toString(),
    });
    setIsDialogOpen(true);
  };

  const normalizeUrl = (path: string) => {
    // Ensure path starts with /blog/ if it's a blog path
    let normalized = path.trim();
    if (!normalized.startsWith('/')) {
      normalized = '/' + normalized;
    }
    return normalized;
  };

  const handleSave = async () => {
    if (!formData.from_path.trim() || !formData.to_path.trim()) {
      toast.error('Both paths are required');
      return;
    }

    if (formData.from_path === formData.to_path) {
      toast.error('From and To paths cannot be the same');
      return;
    }

    setIsSaving(true);
    try {
      const redirectData = {
        from_path: normalizeUrl(formData.from_path),
        to_path: normalizeUrl(formData.to_path),
        status_code: parseInt(formData.status_code),
      };

      if (editingRedirect) {
        const { error } = await supabase
          .from('blog_redirects')
          .update(redirectData)
          .eq('id', editingRedirect.id);

        if (error) throw error;
        toast.success('Redirect updated');
      } else {
        const { error } = await supabase
          .from('blog_redirects')
          .insert([redirectData]);

        if (error) throw error;
        toast.success('Redirect created');
      }

      setIsDialogOpen(false);
      fetchRedirects();
    } catch (error: any) {
      console.error('Error saving redirect:', error);
      if (error.message?.includes('duplicate')) {
        toast.error('A redirect from this path already exists');
      } else {
        toast.error(error.message || 'Failed to save redirect');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this redirect?')) return;

    try {
      const { error } = await supabase
        .from('blog_redirects')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Redirect deleted');
      setRedirects(redirects.filter(r => r.id !== id));
    } catch (error) {
      console.error('Error deleting redirect:', error);
      toast.error('Failed to delete redirect');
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
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <ExternalLink className="h-5 w-5" />
            URL Redirects ({redirects.length})
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Manage 301/302 redirects to preserve SEO when URLs change
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Redirect
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingRedirect ? 'Edit Redirect' : 'Create Redirect'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="from_path">From Path *</Label>
                <Input
                  id="from_path"
                  value={formData.from_path}
                  onChange={(e) => setFormData(prev => ({ ...prev, from_path: e.target.value }))}
                  placeholder="/blog/old-post-slug"
                />
                <p className="text-xs text-muted-foreground">The old URL path that should redirect</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="to_path">To Path *</Label>
                <Input
                  id="to_path"
                  value={formData.to_path}
                  onChange={(e) => setFormData(prev => ({ ...prev, to_path: e.target.value }))}
                  placeholder="/blog/new-post-slug"
                />
                <p className="text-xs text-muted-foreground">The new URL path to redirect to</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status_code">Redirect Type</Label>
                <Select
                  value={formData.status_code}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, status_code: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="301">301 - Permanent (SEO friendly)</SelectItem>
                    <SelectItem value="302">302 - Temporary</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  {editingRedirect ? 'Update' : 'Create'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>From</TableHead>
                <TableHead></TableHead>
                <TableHead>To</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Hits</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {redirects.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No redirects yet. Create one when you change a post URL!
                  </TableCell>
                </TableRow>
              ) : (
                redirects.map(redirect => (
                  <TableRow key={redirect.id}>
                    <TableCell className="font-mono text-sm">{redirect.from_path}</TableCell>
                    <TableCell>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </TableCell>
                    <TableCell className="font-mono text-sm">{redirect.to_path}</TableCell>
                    <TableCell>
                      <Badge variant={redirect.status_code === 301 ? "default" : "secondary"}>
                        {redirect.status_code}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{redirect.hits}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(redirect)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(redirect.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminBlogRedirects;
