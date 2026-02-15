import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { ExternalLink, Link2, Eye, Pencil, AlertCircle, CheckCircle2, Globe } from "lucide-react";
import { toast } from "sonner";
import { PortfolioPreview } from "@/components/portfolio/PortfolioPreview";
import type { PortfolioData, PortfolioVideo, PortfolioService, PortfolioBrand } from "@/pages/PortfolioEdit";

interface CampaignPortfolioTabProps {
  campaignId: string;
  includePortfolioLink: boolean;
  useExternalPortfolio?: boolean;
  externalPortfolioUrl?: string;
  onToggleChange: (checked: boolean) => void;
  onExternalToggleChange?: (checked: boolean) => void;
  onExternalUrlChange?: (url: string) => void;
}

const CampaignPortfolioTab = ({
  campaignId,
  includePortfolioLink,
  useExternalPortfolio = false,
  externalPortfolioUrl = "",
  onToggleChange,
  onExternalToggleChange,
  onExternalUrlChange,
}: CampaignPortfolioTabProps) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [videos, setVideos] = useState<PortfolioVideo[]>([]);
  const [services, setServices] = useState<PortfolioService[]>([]);
  const [brands, setBrands] = useState<PortfolioBrand[]>([]);
  const [saving, setSaving] = useState(false);
  const [localExternalUrl, setLocalExternalUrl] = useState(externalPortfolioUrl);

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: portfolioData } = await supabase
        .from("creator_portfolios")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (portfolioData) {
        setPortfolio(portfolioData as PortfolioData);

        // Fetch related data
        const [videosRes, servicesRes, brandsRes] = await Promise.all([
          supabase
            .from("portfolio_videos")
            .select("*")
            .eq("portfolio_id", portfolioData.id)
            .order("sort_order"),
          supabase
            .from("portfolio_services")
            .select("*")
            .eq("portfolio_id", portfolioData.id)
            .order("sort_order"),
          supabase
            .from("portfolio_brands")
            .select("*")
            .eq("portfolio_id", portfolioData.id)
            .order("sort_order"),
        ]);

        setVideos((videosRes.data || []) as PortfolioVideo[]);
        setServices((servicesRes.data || []) as PortfolioService[]);
        setBrands((brandsRes.data || []) as PortfolioBrand[]);
      }
    } catch (error) {
      console.error("Error fetching portfolio:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleChange = async (checked: boolean) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("campaigns")
        .update({ include_portfolio_link: checked })
        .eq("id", campaignId);

      if (error) throw error;
      onToggleChange(checked);
      toast.success(
        checked
          ? "Portfolio link will be included in emails"
          : "Portfolio link will not be included"
      );
    } catch (error) {
      console.error("Error updating campaign:", error);
      toast.error("Failed to update setting");
    } finally {
      setSaving(false);
    }
  };

  const handleExternalToggleChange = async (checked: boolean) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("campaigns")
        .update({ use_external_portfolio: checked })
        .eq("id", campaignId);

      if (error) throw error;
      onExternalToggleChange?.(checked);
      toast.success(
        checked
          ? "Using external portfolio link"
          : "Using Pittch portfolio"
      );
    } catch (error) {
      console.error("Error updating campaign:", error);
      toast.error("Failed to update setting");
    } finally {
      setSaving(false);
    }
  };

  const handleExternalUrlSave = async () => {
    if (!localExternalUrl.trim()) {
      toast.error("Please enter a valid URL");
      return;
    }
    
    // Basic URL validation
    try {
      new URL(localExternalUrl);
    } catch {
      toast.error("Please enter a valid URL (e.g., https://example.com)");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from("campaigns")
        .update({ external_portfolio_url: localExternalUrl })
        .eq("id", campaignId);

      if (error) throw error;
      onExternalUrlChange?.(localExternalUrl);
      toast.success("External portfolio URL saved");
    } catch (error) {
      console.error("Error saving external URL:", error);
      toast.error("Failed to save URL");
    } finally {
      setSaving(false);
    }
  };

  const pittchPortfolioUrl = portfolio?.slug
    ? `https://pittch.ai/portfolio/${portfolio.slug}`
    : null;
  
  const activePortfolioUrl = useExternalPortfolio ? externalPortfolioUrl : pittchPortfolioUrl;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">Your Portfolio</h2>
          <p className="text-muted-foreground">
            Share your portfolio with brands when pitching
          </p>
        </div>

        <Card className="p-8 text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Portfolio Found</h3>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Create your portfolio to share with brands. Your portfolio showcases
            your work, stats, and services in a beautiful, professional page.
          </p>
          <Button onClick={() => navigate("/portfolio/edit")}>
            <Pencil className="h-4 w-4 mr-2" />
            Create Portfolio
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Your Portfolio</h2>
          <p className="text-muted-foreground">
            Share your portfolio link in pitch emails
          </p>
        </div>
        <div className="flex gap-2">
          {!useExternalPortfolio && portfolio.is_published && pittchPortfolioUrl && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(pittchPortfolioUrl, "_blank")}
            >
              <Eye className="h-4 w-4 mr-2" />
              View Live
            </Button>
          )}
          {!useExternalPortfolio && (
            <Button size="sm" onClick={() => navigate("/dashboard/portfolio")}>
              <Pencil className="h-4 w-4 mr-2" />
              Edit Portfolio
            </Button>
          )}
        </div>
      </div>

      {/* Portfolio Link Toggle */}
      <Card className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Link2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <Label
                htmlFor="portfolio-toggle"
                className="text-sm font-medium cursor-pointer"
              >
                Include portfolio link in emails
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically add your portfolio URL to pitch emails
              </p>
            </div>
          </div>
          <Switch
            id="portfolio-toggle"
            checked={includePortfolioLink}
            onCheckedChange={handleToggleChange}
            disabled={saving || (!useExternalPortfolio && !portfolio.is_published)}
          />
        </div>

        {/* External Portfolio Toggle - Only show when include is enabled */}
        {includePortfolioLink && (
          <div className="border-t pt-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-secondary/50">
                  <Globe className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <Label
                    htmlFor="external-toggle"
                    className="text-sm font-medium cursor-pointer"
                  >
                    Use external portfolio
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Link to your own portfolio hosted outside Pittch
                  </p>
                </div>
              </div>
              <Switch
                id="external-toggle"
                checked={useExternalPortfolio}
                onCheckedChange={handleExternalToggleChange}
                disabled={saving}
              />
            </div>

            {/* External URL Input */}
            {useExternalPortfolio && (
              <div className="mt-3 space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="https://yourportfolio.com"
                    value={localExternalUrl}
                    onChange={(e) => setLocalExternalUrl(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    size="sm"
                    onClick={handleExternalUrlSave}
                    disabled={saving || localExternalUrl === externalPortfolioUrl}
                  >
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
              </div>
            )}

            {/* Pittch Portfolio Status */}
            {!useExternalPortfolio && (
              <>
                {portfolio.is_published && pittchPortfolioUrl && (
                  <div className="mt-3 p-3 bg-muted/50 rounded-lg flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                    <span className="text-sm text-muted-foreground truncate">
                      Will include:{" "}
                      <a
                        href={pittchPortfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        {pittchPortfolioUrl}
                      </a>
                    </span>
                  </div>
                )}

                {!portfolio.is_published && (
                  <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                    <span className="text-sm text-amber-700 dark:text-amber-400">
                      Publish your portfolio first to include the link in emails
                    </span>
                    <Button
                      variant="link"
                      size="sm"
                      className="ml-auto text-amber-700 dark:text-amber-400 p-0 h-auto"
                      onClick={() => navigate("/dashboard/portfolio")}
                    >
                      Go to Portfolio
                      <ExternalLink className="h-3 w-3 ml-1" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Card>

      {/* Portfolio Status */}
      <div className="flex items-center gap-2">
        <Badge variant={portfolio.is_published ? "default" : "secondary"}>
          {portfolio.is_published ? "Published" : "Draft"}
        </Badge>
        {portfolio.display_name && (
          <span className="text-sm text-muted-foreground">
            {portfolio.display_name}
          </span>
        )}
      </div>

      {/* Portfolio Preview */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b bg-muted/30">
          <h3 className="font-medium text-sm text-muted-foreground">
            Portfolio Preview
          </h3>
        </div>
        <div className="overflow-y-auto" style={{ maxHeight: '500px' }}>
          <div 
            className="transform scale-[0.5] origin-top-left w-[200%]"
            style={{ transformOrigin: 'top left' }}
          >
            <PortfolioPreview
              portfolio={portfolio}
              videos={videos}
              services={services}
              brands={brands}
            />
          </div>
        </div>
      </Card>
    </div>
  );
};

export default CampaignPortfolioTab;
