import { memo, useState } from "react";
import { DirectoryBrand } from "@/hooks/useBrandsDirectory";
import BrandLogo from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Globe, 
  ExternalLink, 
  ChevronRight,
  Heart,
  Loader2,
   Linkedin,
   Plus
} from "lucide-react";
import { 
  SiInstagram, 
  SiTiktok, 
  SiX, 
  SiFacebook, 
  SiYoutube 
} from "@icons-pack/react-simple-icons";
import { cn } from "@/lib/utils";

interface BrandDirectoryCardProps {
  brand: DirectoryBrand;
  onClick: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (brandId: string) => Promise<boolean>;
   onAddToList?: (brandId: string) => void;
   showAddToList?: boolean;
}

const SocialIcon = memo(({ 
  url, 
  icon: Icon, 
  label,
  color
}: { 
  url: string | null; 
  icon: React.ElementType; 
  label: string;
  color: string;
}) => {
  if (!url) return null;
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="flex items-center justify-center w-8 h-8 rounded-full bg-muted hover:bg-primary/10 transition-colors"
      title={label}
    >
      <Icon className="h-4 w-4" style={{ color }} />
    </a>
  );
});

SocialIcon.displayName = "SocialIcon";

const BrandDirectoryCard = memo(({ brand, onClick, isFavorite = false, onToggleFavorite, onAddToList, showAddToList = true }: BrandDirectoryCardProps) => {
  const [isToggling, setIsToggling] = useState(false);
  
  const hasSocials = brand.social_instagram || brand.social_tiktok || 
    brand.social_twitter || brand.social_linkedin || 
    brand.social_facebook || brand.social_youtube;

  const truncatedDescription = brand.description
    ? brand.description.length > 100
      ? brand.description.slice(0, 100) + "..."
      : brand.description
    : null;

  const formatWebsite = (url: string | null) => {
    if (!url) return null;
    return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  };

  const handleAddToListClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToList?.(brand.id);
  };

  return (
    <div
      onClick={onClick}
      className="group bg-card border border-primary/40 rounded-xl p-6 hover:shadow-lg hover:border-primary hover:bg-primary/5 transition-all duration-200 cursor-pointer flex flex-col h-full relative"
    >
      {/* Add to List Button */}
      {showAddToList && onAddToList && (
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "absolute top-3 right-3 h-8 w-8 rounded-full transition-all z-10 text-muted-foreground hover:text-primary hover:bg-primary/10 opacity-0 group-hover:opacity-100"
          )}
          onClick={handleAddToListClick}
        >
          <Plus className="h-4 w-4" />
        </Button>
      )}

      {/* Favorite indicator (heart) */}
      {isFavorite && (
        <div className="absolute top-3 left-3 z-10">
          <Heart className="h-4 w-4 text-red-500 fill-red-500" />
        </div>
      )}

      {/* Logo - Centered */}
      <div className="flex justify-center mb-4">
        <BrandLogo
          name={brand.name}
          logoUrl={brand.logo_url}
          website={brand.website}
          size="lg"
          className="group-hover:scale-105 transition-transform duration-200"
        />
      </div>

      {/* Brand Name */}
      <h3 className="font-semibold text-foreground text-center mb-1 line-clamp-1 group-hover:text-primary transition-colors">
        {brand.name}
      </h3>

      {/* Website */}
      {brand.website && (
        <a
          href={brand.website.startsWith("http") ? brand.website : `https://${brand.website}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex items-center justify-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors mb-3"
        >
          <Globe className="h-3 w-3" />
          <span className="truncate max-w-[140px]">{formatWebsite(brand.website)}</span>
          <ExternalLink className="h-3 w-3 opacity-50" />
        </a>
      )}

      {/* Social Icons Row */}
      {hasSocials && (
        <div className="flex items-center justify-center gap-1 mb-3">
          <SocialIcon url={brand.social_instagram} icon={SiInstagram} label="Instagram" color="#E4405F" />
          <SocialIcon url={brand.social_tiktok} icon={SiTiktok} label="TikTok" color="#000000" />
          <SocialIcon url={brand.social_twitter} icon={SiX} label="X" color="#000000" />
          <SocialIcon url={brand.social_linkedin} icon={Linkedin} label="LinkedIn" color="#0A66C2" />
          <SocialIcon url={brand.social_facebook} icon={SiFacebook} label="Facebook" color="#1877F2" />
          <SocialIcon url={brand.social_youtube} icon={SiYoutube} label="YouTube" color="#FF0000" />
        </div>
      )}

      {/* Category Badge & Contacts Count */}
      <div className="flex justify-center gap-2 mb-3 flex-wrap">
        {brand.category && (
          <Badge variant="secondary" className="text-xs">
            {brand.category}
          </Badge>
        )}
        {brand.decisionMakers && brand.decisionMakers.length > 1 && (
          <Badge variant="outline" className="text-xs border-primary/30 text-primary">
            {brand.decisionMakers.length} contacts
          </Badge>
        )}
      </div>

      {/* Description Snippet */}
      {truncatedDescription && (
        <p className="text-xs text-muted-foreground text-center line-clamp-2 flex-1 mb-3">
          {truncatedDescription}
        </p>
      )}

      {/* Expand Indicator */}
      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground group-hover:text-primary transition-colors mt-auto pt-2">
        <span>View details</span>
        <ChevronRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
      </div>
    </div>
  );
});

BrandDirectoryCard.displayName = "BrandDirectoryCard";

export default BrandDirectoryCard;
