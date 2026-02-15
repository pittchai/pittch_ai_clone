import { useState, useEffect, lazy, Suspense, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { 
  User, 
  Share2, 
  Palette, 
  Video, 
  Briefcase, 
  Eye, 
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Globe,
  BarChart3,
  Link,
  ArrowLeft,
} from "lucide-react";
import { TabSkeleton } from "@/components/portfolio/TabSkeleton";
import DashboardLayout from "@/components/DashboardLayout";
import type { PortfolioData, PortfolioVideo, PortfolioService, PortfolioBrand } from "@/pages/PortfolioEdit";
import { markChecklistComplete } from "@/components/onboarding/OnboardingChecklist";

// Lazy load all portfolio tabs - only loads when tab is activated
// These components use named exports, so we wrap them correctly
const LazyProfileTab = lazy(() => import("@/components/portfolio/ProfileTab").then(mod => ({ default: mod.ProfileTab })));
const LazySocialStatsTab = lazy(() => import("@/components/portfolio/SocialStatsTab").then(mod => ({ default: mod.SocialStatsTab })));
const LazyContentTab = lazy(() => import("@/components/portfolio/ContentTab").then(mod => ({ default: mod.ContentTab })));
const LazyServicesTab = lazy(() => import("@/components/portfolio/ServicesTab").then(mod => ({ default: mod.ServicesTab })));
const LazyDesignTab = lazy(() => import("@/components/portfolio/DesignTab").then(mod => ({ default: mod.DesignTab })));
const LazyUrlTab = lazy(() => import("@/components/portfolio/UrlTab").then(mod => ({ default: mod.UrlTab })));
const LazyAnalyticsTab = lazy(() => import("@/components/portfolio/AnalyticsTab").then(mod => ({ default: mod.AnalyticsTab })));

// Lazy load PortfolioPreview - only loads when preview is shown
const LazyPortfolioPreview = lazy(() => import("@/components/portfolio/PortfolioPreview").then(mod => ({ default: mod.PortfolioPreview })));

const DashboardPortfolioEditor = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [videos, setVideos] = useState<PortfolioVideo[]>([]);
  const [services, setServices] = useState<PortfolioService[]>([]);
  const [brands, setBrands] = useState<PortfolioBrand[]>([]);
  const [activeTab, setActiveTab] = useState("profile");
  const [linkCopied, setLinkCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Generate slug from name
  const generateSlug = (name: string): string => {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .trim();
    const randomSuffix = Math.random().toString(36).substring(2, 6);
    return `${baseSlug}-${randomSuffix}`;
  };

  useEffect(() => {
    fetchOrCreatePortfolio();
  }, []);

  const fetchOrCreatePortfolio = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Check if portfolio exists
      const { data: portfolioData, error: portfolioError } = await supabase
        .from("creator_portfolios")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (portfolioError) throw portfolioError;

      if (portfolioData) {
        setPortfolio(portfolioData as PortfolioData);

        // Fetch related data in parallel
        const [videosRes, servicesRes, brandsRes] = await Promise.all([
          supabase.from("portfolio_videos").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
          supabase.from("portfolio_services").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
          supabase.from("portfolio_brands").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
        ]);

        setVideos((videosRes.data as PortfolioVideo[]) || []);
        setServices((servicesRes.data as PortfolioService[]) || []);
        setBrands((brandsRes.data as PortfolioBrand[]) || []);
      } else {
        // Auto-create portfolio for paid dashboard users
        await createPortfolioForPaidUser(user);
      }
    } catch (error: any) {
      console.error("Error fetching portfolio:", error);
      toast.error("Failed to load portfolio");
    } finally {
      setLoading(false);
    }
  };

  const createPortfolioForPaidUser = async (user: any) => {
    try {
      // Get user profile for display name
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", user.id)
        .single();

      const displayName = profile?.full_name || user.user_metadata?.full_name || "Creator";
      const slug = generateSlug(displayName);

      const { data, error } = await supabase.from("creator_portfolios").insert({
        user_id: user.id,
        slug,
        display_name: displayName,
        email: profile?.email || user.email,
      }).select().single();

      if (error) throw error;

      setPortfolio(data as PortfolioData);
      toast.success("Portfolio created! Start customizing it.");
    } catch (error: any) {
      console.error("Error creating portfolio:", error);
      toast.error("Failed to create portfolio");
    }
  };

  // Track if we've marked checklist complete
  const hasMarkedChecklist = useRef(false);

  const savePortfolio = async (updates: Partial<PortfolioData>, options?: { quiet?: boolean }) => {
    if (!portfolio) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from("creator_portfolios")
        .update(updates)
        .eq("id", portfolio.id);

      if (error) throw error;
      
      setPortfolio({ ...portfolio, ...updates });
      
      // Mark checklist item as complete on first save
      if (!hasMarkedChecklist.current) {
        hasMarkedChecklist.current = true;
        markChecklistComplete('create_portfolio');
      }
      
      if (!options?.quiet) {
        toast.success("Changes saved!");
      }
    } catch (error: any) {
      console.error("Error saving portfolio:", error);
      toast.error("Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async () => {
    if (!portfolio) return;
    const newPublishState = !portfolio.is_published;
    await savePortfolio({ is_published: newPublishState });
    if (newPublishState) {
      toast.success("Your portfolio is now live! 🎉");
    }
  };

  const copyLink = () => {
    if (!portfolio) return;
    if (!portfolio.is_published) {
      toast.error("Publish your portfolio first to share the link");
      return;
    }
    const url = `${window.location.origin}/portfolio/${portfolio.slug}`;
    navigator.clipboard.writeText(url);
    setLinkCopied(true);
    toast.success("Link copied to clipboard!");
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const viewPortfolio = () => {
    if (!portfolio) return;
    window.open(`/portfolio/${portfolio.slug}`, "_blank");
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-muted-foreground">Loading your portfolio...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (showPreview && portfolio) {
    return (
      <DashboardLayout>
        <div className="min-h-screen bg-background -m-4 sm:-m-6">
          <div className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b p-4">
            <div className="container mx-auto flex items-center justify-between">
              <Button variant="ghost" onClick={() => setShowPreview(false)}>
                ← Back to Editor
              </Button>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  onClick={copyLink}
                  disabled={!portfolio.is_published}
                  title={!portfolio.is_published ? "Publish your portfolio first" : undefined}
                >
                  {linkCopied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                  {linkCopied ? "Copied!" : "Copy Link"}
                </Button>
                <Button onClick={togglePublish}>
                  {portfolio.is_published ? "Unpublish" : "Publish"}
                </Button>
              </div>
            </div>
          </div>
          <Suspense fallback={
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          }>
            <LazyPortfolioPreview 
              portfolio={portfolio} 
              videos={videos} 
              services={services} 
              brands={brands} 
            />
          </Suspense>
        </div>
      </DashboardLayout>
    );
  }

  if (!portfolio) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <h2 className="text-xl font-bold mb-4">Unable to load portfolio</h2>
            <p className="text-muted-foreground mb-6">
              There was an issue loading your portfolio. Please try again.
            </p>
            <Button onClick={() => window.location.reload()}>
              Retry
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate("/brands")}
              className="hidden sm:flex"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Portfolio Builder</h1>
              <p className="text-muted-foreground text-sm mt-1">
                Create your professional media kit to share with brands
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
              <Eye className="h-4 w-4 mr-1.5" />
              Preview
            </Button>
            
            <Button 
              variant="outline" 
              size="sm" 
              onClick={copyLink}
              disabled={!portfolio.is_published}
              title={!portfolio.is_published ? "Publish your portfolio first" : undefined}
            >
              {linkCopied ? <Check className="h-4 w-4 sm:mr-1.5" /> : <Share2 className="h-4 w-4 sm:mr-1.5" />}
              <span className="hidden sm:inline">{linkCopied ? "Copied!" : "Share"}</span>
            </Button>
            
            <Button 
              size="sm" 
              onClick={togglePublish}
              variant={portfolio.is_published ? "outline" : "default"}
            >
              {portfolio.is_published ? (
                <>
                  <Check className="h-4 w-4 mr-1.5 text-green-600" />
                  Published
                </>
              ) : (
                <>
                  <Globe className="h-4 w-4 mr-1.5" />
                  Publish
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Status banner */}
        {portfolio.is_published && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check className="h-5 w-5 text-green-600" />
              <span className="text-green-800 font-medium">Your portfolio is live!</span>
            </div>
            <Button variant="ghost" size="sm" onClick={viewPortfolio} className="text-green-700">
              View <ExternalLink className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto flex-nowrap mb-6 bg-secondary/50">
            <TabsTrigger value="profile" className="gap-1.5">
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
            <TabsTrigger value="social" className="gap-1.5">
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Social</span>
            </TabsTrigger>
            <TabsTrigger value="content" className="gap-1.5">
              <Video className="h-4 w-4" />
              <span className="hidden sm:inline">Portfolio</span>
            </TabsTrigger>
            <TabsTrigger value="services" className="gap-1.5">
              <Briefcase className="h-4 w-4" />
              <span className="hidden sm:inline">Services</span>
            </TabsTrigger>
            <TabsTrigger value="design" className="gap-1.5">
              <Palette className="h-4 w-4" />
              <span className="hidden sm:inline">Design</span>
            </TabsTrigger>
            <TabsTrigger value="url" className="gap-1.5">
              <Link className="h-4 w-4" />
              <span className="hidden sm:inline">URL</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Suspense fallback={<TabSkeleton />}>
              <LazyProfileTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving}
                brands={brands}
                setBrands={setBrands}
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="social">
            <Suspense fallback={<TabSkeleton />}>
              <LazySocialStatsTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="content">
            <Suspense fallback={<TabSkeleton />}>
              <LazyContentTab 
                portfolio={portfolio}
                videos={videos}
                setVideos={setVideos}
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="services">
            <Suspense fallback={<TabSkeleton />}>
              <LazyServicesTab 
                portfolio={portfolio}
                services={services}
                setServices={setServices}
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="design">
            <Suspense fallback={<TabSkeleton />}>
              <LazyDesignTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="url">
            <Suspense fallback={<TabSkeleton />}>
              <LazyUrlTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="analytics">
            <Suspense fallback={<TabSkeleton />}>
              <LazyAnalyticsTab portfolioId={portfolio.id} />
            </Suspense>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPortfolioEditor;
