import { PortfolioTemplate } from "./templates/PortfolioTemplate";
import type { PortfolioData, PortfolioVideo, PortfolioService, PortfolioBrand } from "@/pages/PortfolioEdit";

interface PortfolioPreviewProps {
  portfolio: PortfolioData;
  videos: PortfolioVideo[];
  services: PortfolioService[];
  brands: PortfolioBrand[];
  onContactClick?: () => void;
  onSocialClick?: (platform: string) => void;
  onVideoPlay?: (videoId: string) => void;
  onViewWorkClick?: () => void;
}

export const PortfolioPreview = ({ 
  portfolio, 
  videos, 
  services, 
  brands,
  onContactClick,
  onSocialClick,
  onVideoPlay,
  onViewWorkClick,
}: PortfolioPreviewProps) => {
  const templateProps = {
    portfolio,
    videos,
    services,
    brands,
    customColors: {
      primaryColor: portfolio.primary_color || "#EC4899",
      accentColor: portfolio.accent_color || "#DB2777",
    },
    fonts: {
      headingFont: portfolio.heading_font || "Poppins",
      bodyFont: portfolio.body_font || "Inter",
    },
    benefits: portfolio.benefits || undefined,
    onContactClick,
    onSocialClick,
    onVideoPlay,
    onViewWorkClick,
  };

  return <PortfolioTemplate {...templateProps} />;
};
