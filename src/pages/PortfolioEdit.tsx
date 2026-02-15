import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  User, 
  Share2, 
  Palette, 
  Video, 
  Briefcase, 
  Eye, 
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Globe,
  BarChart3,
  Link,
  LogOut
} from "lucide-react";
import Logo from "@/components/Logo";
import { ProfileTab } from "@/components/portfolio/ProfileTab";
import { SocialStatsTab } from "@/components/portfolio/SocialStatsTab";
import { ContentTab } from "@/components/portfolio/ContentTab";
import { ServicesTab } from "@/components/portfolio/ServicesTab";
import { DesignTab } from "@/components/portfolio/DesignTab";
import { persistUtmToProfile } from "@/lib/utm-tracking";
import { UrlTab } from "@/components/portfolio/UrlTab";
import { AnalyticsTab } from "@/components/portfolio/AnalyticsTab";
import { PortfolioPreview } from "@/components/portfolio/PortfolioPreview";

export interface PortfolioData {
  id: string;
  user_id: string;
  slug: string;
  display_name: string | null;
  tagline: string | null;
  bio: string | null;
  header_bio: string | null;
  avatar_url: string | null;
  header_image_url: string | null;
  secondary_image_url: string | null;
  about_image_url: string | null;
  location: string | null;
  instagram_handle: string | null;
  instagram_followers: number | null;
  tiktok_handle: string | null;
  tiktok_followers: number | null;
  youtube_handle: string | null;
  youtube_subscribers: number | null;
  engagement_rate: number | null;
  template: string;
  primary_color: string;
  accent_color: string;
  heading_font: string;
  body_font: string;
  email: string | null;
  contact_button_text: string | null;
  is_published: boolean;
  benefits: string[] | null;
}

export interface PortfolioVideo {
  id: string;
  portfolio_id: string;
  video_url: string;
  thumbnail_url: string | null;
  title: string | null;
  views_display: string | null;
  sort_order: number;
  video_file_url?: string | null;
  is_uploaded?: boolean;
}

export interface PortfolioService {
  id: string;
  portfolio_id: string;
  title: string;
  description: string | null;
  platform: string | null;
  price: string | null;
  is_contact_for_price: boolean;
  sort_order: number;
}

export interface PortfolioBrand {
  id: string;
  portfolio_id: string;
  brand_name: string;
  logo_url: string | null;
  website: string | null;
  sort_order: number;
}

const PortfolioEdit = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
    fetchPortfolio();
  }, []);

  // Handle OAuth callback for portfolio signup
  useEffect(() => {
    const isPortfolioSignup = searchParams.get("portfolio_signup") === "true";
    if (isPortfolioSignup && portfolio === null && !loading) {
      // User just signed up via OAuth - create portfolio
      createPortfolioForOAuthUser();
    }
  }, [searchParams, portfolio, loading]);

  const createPortfolioForOAuthUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const slug = generateSlug(user.user_metadata?.full_name || "creator");
    
    // Update profile for portfolio-only user
    await supabase
      .from("profiles")
      .update({ 
        user_type: "portfolio_only",
        onboarding_completed: true 
      })
      .eq("id", user.id);

    // Update subscription
    await supabase
      .from("subscriptions")
      .update({ access_status: "portfolio_only" })
      .eq("user_id", user.id);

    // Create portfolio
    const { data, error } = await supabase.from("creator_portfolios").insert({
      user_id: user.id,
      slug,
      display_name: user.user_metadata?.full_name || "Creator",
      email: user.email,
    }).select().single();

    if (error) {
      console.error("Error creating portfolio:", error);
      toast.error("Failed to create portfolio");
    } else {
      // Persist UTM tracking data for OAuth users
      persistUtmToProfile(user.id).catch(err => 
        console.warn("Failed to persist UTM data:", err)
      );
      
      setPortfolio(data as PortfolioData);
      toast.success("Portfolio created! Start customizing it.");
    }
  };

  const fetchPortfolio = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/portfolio/signup");
        return;
      }

      // SECURITY: Verify user has portfolio access (active or portfolio_only)
      const { data: subscription } = await supabase
        .from("subscriptions")
        .select("access_status")
        .eq("user_id", user.id)
        .single();

      const accessStatus = subscription?.access_status;
      
      // If user has active subscription, redirect to dashboard portfolio
      if (accessStatus === 'active') {
        navigate("/portfolio/edit");
        return;
      }
      
      // Only portfolio_only users continue here
      if (accessStatus !== 'portfolio_only') {
        console.log("Portfolio access denied:", accessStatus);
        toast.error("Please subscribe to access the portfolio editor");
        navigate("/subscribe");
        return;
      }

      const { data: portfolioData, error: portfolioError } = await supabase
        .from("creator_portfolios")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (portfolioError) throw portfolioError;

      if (portfolioData) {
        setPortfolio(portfolioData as PortfolioData);

        // Fetch related data
        const [videosRes, servicesRes, brandsRes] = await Promise.all([
          supabase.from("portfolio_videos").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
          supabase.from("portfolio_services").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
          supabase.from("portfolio_brands").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
        ]);

        setVideos((videosRes.data as PortfolioVideo[]) || []);
        setServices((servicesRes.data as PortfolioService[]) || []);
        setBrands((brandsRes.data as PortfolioBrand[]) || []);
      }
    } catch (error: any) {
      console.error("Error fetching portfolio:", error);
      toast.error("Failed to load portfolio");
    } finally {
      setLoading(false);
    }
  };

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
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading your portfolio...</p>
        </div>
      </div>
    );
  }

  const createPortfolioDirectly = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }

    setLoading(true);
    const slug = generateSlug(user.user_metadata?.full_name || user.email?.split("@")[0] || "creator");
    
    const { data, error } = await supabase.from("creator_portfolios").insert({
      user_id: user.id,
      slug,
      display_name: user.user_metadata?.full_name || "Creator",
      email: user.email,
    }).select().single();

    if (error) {
      console.error("Error creating portfolio:", error);
      toast.error("Failed to create portfolio");
      setLoading(false);
    } else {
      setPortfolio(data as PortfolioData);
      toast.success("Portfolio created! Start customizing it.");
      setLoading(false);
    }
  };

  if (!portfolio) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="p-8 text-center max-w-md">
          <h2 className="text-xl font-bold mb-4">No Portfolio Found</h2>
          <p className="text-muted-foreground mb-6">
            It looks like you don't have a portfolio yet. Let's create one!
          </p>
          <Button onClick={createPortfolioDirectly}>
            Create Portfolio
          </Button>
        </Card>
      </div>
    );
  }

  if (showPreview) {
    return (
      <div className="min-h-screen bg-background">
        <div className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-b p-4">
          <div className="container mx-auto flex items-center justify-between">
            <Button variant="ghost" onClick={() => setShowPreview(false)}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Editor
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
        <div className="pt-20">
          <PortfolioPreview 
            portfolio={portfolio} 
            videos={videos} 
            services={services} 
            brands={brands} 
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Logo size="sm" />
              <div className="hidden sm:block h-6 w-px bg-border" />
              <span className="hidden sm:block text-sm text-muted-foreground">Portfolio Builder</span>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
                <Eye className="h-4 w-4 mr-1.5" />
                <span className="hidden sm:inline">Preview</span>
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
                    <span className="hidden sm:inline">Published</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-4 w-4 mr-1.5" />
                    <span className="hidden sm:inline">Publish</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto px-4 py-6">
        <div className="max-w-4xl mx-auto">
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
              <ProfileTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving}
                brands={brands}
                setBrands={setBrands}
              />
            </TabsContent>

            <TabsContent value="social">
              <SocialStatsTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </TabsContent>

            <TabsContent value="content">
              <ContentTab 
                portfolio={portfolio}
                videos={videos}
                setVideos={setVideos}
              />
            </TabsContent>

            <TabsContent value="services">
              <ServicesTab 
                portfolio={portfolio}
                services={services}
                setServices={setServices}
              />
            </TabsContent>

            <TabsContent value="design">
              <DesignTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </TabsContent>

            <TabsContent value="url">
              <UrlTab 
                portfolio={portfolio} 
                onSave={savePortfolio} 
                saving={saving} 
              />
            </TabsContent>

            <TabsContent value="analytics">
              <AnalyticsTab portfolioId={portfolio.id} />
            </TabsContent>
          </Tabs>

          {/* Upgrade CTA */}
          <Card className="mt-8 p-6 bg-gradient-to-r from-primary/10 to-accent border-primary/20">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-lg mb-1">Want to land more brand deals?</h3>
                <p className="text-muted-foreground text-sm">
                  Upgrade to Pittch Pro and access 100K+ verified brand contacts, AI pitch writing, and more.
                </p>
              </div>
              <Button onClick={() => navigate("/subscribe")} className="shrink-0">
                Upgrade to Pro
              </Button>
            </div>
          </Card>

          {/* Log out button */}
          <div className="mt-8 flex justify-center">
            <Button 
              variant="ghost" 
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate("/");
              }}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log out
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PortfolioEdit;
