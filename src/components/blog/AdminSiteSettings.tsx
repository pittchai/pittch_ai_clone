import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Save, Globe, Code, Search, Share2 } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

interface SiteSettings {
  id: string;
  domain: string;
  site_name: string;
  default_robots_index: boolean;
  default_robots_follow: boolean;
  gsc_verification_meta: string | null;
  ga4_measurement_id: string | null;
  custom_head_scripts: string | null;
  custom_body_scripts: string | null;
  default_og_image_url: string | null;
  social_twitter_handle: string | null;
}

const AdminSiteSettings = () => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('site_settings')
        .select('*')
        .single();

      if (error) throw error;
      setSettings(data);
    } catch (error) {
      console.error('Error fetching site settings:', error);
      toast.error('Failed to load site settings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('site_settings')
        .update({
          site_name: settings.site_name,
          default_robots_index: settings.default_robots_index,
          default_robots_follow: settings.default_robots_follow,
          gsc_verification_meta: settings.gsc_verification_meta || null,
          ga4_measurement_id: settings.ga4_measurement_id || null,
          custom_head_scripts: settings.custom_head_scripts || null,
          custom_body_scripts: settings.custom_body_scripts || null,
          default_og_image_url: settings.default_og_image_url || null,
          social_twitter_handle: settings.social_twitter_handle || null,
        })
        .eq('id', settings.id);

      if (error) throw error;
      toast.success('Site settings saved');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    setSettings(prev => prev ? { ...prev, [key]: value } : null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!settings) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">No site settings found</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Site Settings</h2>
          <p className="text-muted-foreground">Configure SEO defaults and integrations for your blog</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Save Settings
        </Button>
      </div>

      {/* General Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            General Settings
          </CardTitle>
          <CardDescription>Basic site information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="domain">Domain</Label>
              <Input
                id="domain"
                value={settings.domain}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Domain cannot be changed here</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="siteName">Site Name</Label>
              <Input
                id="siteName"
                value={settings.site_name || ''}
                onChange={(e) => updateSetting('site_name', e.target.value)}
                placeholder="My Blog"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SEO Defaults */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            SEO Defaults
          </CardTitle>
          <CardDescription>Default indexing behavior for new posts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Default Robots Index</Label>
              <p className="text-xs text-muted-foreground">
                Allow search engines to index posts by default
              </p>
            </div>
            <Switch
              checked={settings.default_robots_index}
              onCheckedChange={(checked) => updateSetting('default_robots_index', checked)}
            />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Default Robots Follow</Label>
              <p className="text-xs text-muted-foreground">
                Allow search engines to follow links by default
              </p>
            </div>
            <Switch
              checked={settings.default_robots_follow}
              onCheckedChange={(checked) => updateSetting('default_robots_follow', checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Social & Sharing */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            Social & Sharing
          </CardTitle>
          <CardDescription>Configure social sharing defaults</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="defaultOgImage">Default OG Image URL</Label>
            <Input
              id="defaultOgImage"
              value={settings.default_og_image_url || ''}
              onChange={(e) => updateSetting('default_og_image_url', e.target.value)}
              placeholder="https://pittch.ai/og-image.png"
            />
            <p className="text-xs text-muted-foreground">
              Fallback image for social sharing when a post has no featured image
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="twitterHandle">Twitter Handle</Label>
            <Input
              id="twitterHandle"
              value={settings.social_twitter_handle || ''}
              onChange={(e) => updateSetting('social_twitter_handle', e.target.value)}
              placeholder="@pittchapp"
            />
          </div>
        </CardContent>
      </Card>

      {/* Search Console & Analytics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Search Console & Analytics
          </CardTitle>
          <CardDescription>Connect Google services</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="gscMeta">Google Search Console Verification</Label>
            <Input
              id="gscMeta"
              value={settings.gsc_verification_meta || ''}
              onChange={(e) => updateSetting('gsc_verification_meta', e.target.value)}
              placeholder="Paste the content value from GSC meta tag"
            />
            <p className="text-xs text-muted-foreground">
              Enter only the content attribute value, e.g., "abc123xyz"
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ga4Id">GA4 Measurement ID</Label>
            <Input
              id="ga4Id"
              value={settings.ga4_measurement_id || ''}
              onChange={(e) => updateSetting('ga4_measurement_id', e.target.value)}
              placeholder="G-XXXXXXXXXX"
            />
          </div>
        </CardContent>
      </Card>

      {/* Custom Scripts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Custom Scripts
          </CardTitle>
          <CardDescription>Add custom code to your blog pages</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="headScripts">Custom Head Scripts</Label>
            <Textarea
              id="headScripts"
              value={settings.custom_head_scripts || ''}
              onChange={(e) => updateSetting('custom_head_scripts', e.target.value)}
              placeholder="<!-- Scripts to inject in <head> -->"
              rows={4}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Injected before closing &lt;/head&gt; tag
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bodyScripts">Custom Body Scripts</Label>
            <Textarea
              id="bodyScripts"
              value={settings.custom_body_scripts || ''}
              onChange={(e) => updateSetting('custom_body_scripts', e.target.value)}
              placeholder="<!-- Scripts to inject before </body> -->"
              rows={4}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Injected before closing &lt;/body&gt; tag
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminSiteSettings;
