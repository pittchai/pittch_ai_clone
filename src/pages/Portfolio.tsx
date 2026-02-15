import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { PortfolioPreview } from "@/components/portfolio/PortfolioPreview";
import type { PortfolioData, PortfolioVideo, PortfolioService, PortfolioBrand } from "@/pages/PortfolioEdit";
import { Helmet } from "react-helmet-async";
import { usePortfolioAnalytics } from "@/hooks/usePortfolioAnalytics";

const Portfolio = () => {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [videos, setVideos] = useState<PortfolioVideo[]>([]);
  const [services, setServices] = useState<PortfolioService[]>([]);
  const [brands, setBrands] = useState<PortfolioBrand[]>([]);
  const [notFound, setNotFound] = useState(false);

  // Analytics tracking
  const { 
    trackContactClick, 
    trackSocialClick, 
    trackVideoPlay,
    trackViewWork 
  } = usePortfolioAnalytics(portfolio?.id);

  useEffect(() => {
    if (slug) fetchPortfolio();
  }, [slug]);

  const fetchPortfolio = async () => {
    try {
      const { data: portfolioData, error } = await supabase
        .from("creator_portfolios")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (error) throw error;
      if (!portfolioData) {
        setNotFound(true);
        return;
      }

      setPortfolio(portfolioData as PortfolioData);

      const [videosRes, servicesRes, brandsRes] = await Promise.all([
        supabase.from("portfolio_videos").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
        supabase.from("portfolio_services").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
        supabase.from("portfolio_brands").select("*").eq("portfolio_id", portfolioData.id).order("sort_order"),
      ]);

      setVideos((videosRes.data as PortfolioVideo[]) || []);
      setServices((servicesRes.data as PortfolioService[]) || []);
      setBrands((brandsRes.data as PortfolioBrand[]) || []);
    } catch (error) {
      console.error("Error fetching portfolio:", error);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (notFound || !portfolio) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Portfolio Not Found</h1>
          <p className="text-muted-foreground">This portfolio doesn't exist or isn't published yet.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{portfolio.display_name} | UGC Creator Portfolio</title>
        <meta name="description" content={portfolio.bio || `${portfolio.display_name}'s UGC creator portfolio`} />
        <meta property="og:title" content={`${portfolio.display_name} | UGC Creator`} />
        <meta property="og:description" content={portfolio.bio || portfolio.tagline || "UGC Creator Portfolio"} />
        {portfolio.avatar_url && <meta property="og:image" content={portfolio.avatar_url} />}
      </Helmet>
      <PortfolioPreview 
        portfolio={portfolio} 
        videos={videos} 
        services={services} 
        brands={brands}
        onContactClick={trackContactClick}
        onSocialClick={trackSocialClick}
        onVideoPlay={trackVideoPlay}
        onViewWorkClick={trackViewWork}
      />
    </>
  );
};

export default Portfolio;
