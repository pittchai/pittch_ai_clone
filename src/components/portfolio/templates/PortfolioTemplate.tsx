import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Mail, MapPin, Check, Video, Play } from "lucide-react";
import { SiInstagram, SiTiktok, SiYoutube } from "@icons-pack/react-simple-icons";
import type { PortfolioData, PortfolioVideo, PortfolioService, PortfolioBrand } from "@/pages/PortfolioEdit";
import BrandLogo from "@/components/BrandLogo";

interface TemplateProps {
  portfolio: PortfolioData;
  videos: PortfolioVideo[];
  services: PortfolioService[];
  brands: PortfolioBrand[];
  customColors: { primaryColor: string; accentColor: string };
  fonts: { headingFont: string; bodyFont: string };
  benefits?: string[];
  onContactClick?: () => void;
  onSocialClick?: (platform: string) => void;
  onVideoPlay?: (videoId: string) => void;
  onViewWorkClick?: () => void;
}

const formatNumber = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
  return num.toString();
};

const getSocialUrl = (handle: string | null, platform: 'instagram' | 'tiktok' | 'youtube'): string => {
  if (!handle) return '#';
  
  // If it's already a full URL, use it directly
  if (handle.startsWith('http://') || handle.startsWith('https://')) {
    return handle;
  }
  
  // Otherwise, construct the URL from the handle
  const cleanHandle = handle.replace(/^@/, '');
  switch (platform) {
    case 'instagram':
      return `https://instagram.com/${cleanHandle}`;
    case 'tiktok':
      return `https://tiktok.com/@${cleanHandle}`;
    case 'youtube':
      return `https://youtube.com/@${cleanHandle}`;
    default:
      return '#';
  }
};

const getEmbedUrl = (url: string): string | null => {
  // YouTube
  const youtubeMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/);
  if (youtubeMatch) {
    return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
  }
  
  // TikTok
  const tiktokMatch = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
  if (tiktokMatch) {
    return `https://www.tiktok.com/embed/v2/${tiktokMatch[1]}`;
  }
  
  // Instagram Reels
  const igMatch = url.match(/instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]+)/);
  if (igMatch) {
    return `https://www.instagram.com/p/${igMatch[1]}/embed`;
  }
  
  return null;
};

const isUploadedVideo = (video: PortfolioVideo): boolean => {
  return !!video.is_uploaded || !!video.video_file_url;
};

// Video card component with thumbnail and play button
const VideoCard = ({ 
  video, 
  accentColor, 
  dividerColor, 
  textSecondary,
  textPrimary,
  onVideoPlay,
}: { 
  video: PortfolioVideo; 
  accentColor: string;
  dividerColor: string;
  textSecondary: string;
  textPrimary: string;
  onVideoPlay?: (videoId: string) => void;
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const uploaded = isUploadedVideo(video);
  const embedUrl = !uploaded ? getEmbedUrl(video.video_url) : null;
  const videoFileUrl = video.video_file_url || video.video_url;

  const handlePlay = () => {
    setIsPlaying(true);
    onVideoPlay?.(video.id);
  };

  return (
    <div className="space-y-2">
      <div
        className="aspect-[9/16] rounded-xl overflow-hidden relative group cursor-pointer"
        style={{ 
          backgroundColor: '#F5F5F5',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
        }}
        onClick={!isPlaying ? handlePlay : undefined}
      >
        {isPlaying ? (
          // Show video/embed when playing
          uploaded ? (
            <video
              src={videoFileUrl}
              className="w-full h-full object-cover"
              controls
              autoPlay
              playsInline
            />
          ) : embedUrl ? (
            <iframe
              src={`${embedUrl}?autoplay=1`}
              title={video.title || "Video"}
              className="w-full h-full"
              frameBorder={0}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Video className="w-12 h-12" style={{ color: dividerColor }} />
            </div>
          )
        ) : (
          // Show thumbnail with play button
          <>
            {video.thumbnail_url ? (
              <img 
                src={video.thumbnail_url} 
                alt={video.title || "Video thumbnail"} 
                className="w-full h-full object-cover"
              />
            ) : uploaded ? (
              <video
                src={videoFileUrl}
                className="w-full h-full object-cover"
                preload="auto"
                muted
                playsInline
                onLoadedData={(e) => {
                  const vid = e.currentTarget;
                  vid.currentTime = Math.min(1, vid.duration * 0.25);
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Video className="w-12 h-12" style={{ color: dividerColor }} />
              </div>
            )}
            {/* Play button overlay */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
              <div 
                className="w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-sm transition-transform group-hover:scale-110"
                style={{ backgroundColor: `${accentColor}e6` }}
              >
                <Play className="w-6 h-6 text-white ml-1" fill="white" />
              </div>
            </div>
          </>
        )}
      </div>
      {/* Video Title */}
      {video.title && (
        <p 
          className="text-sm font-medium text-center truncate px-1"
          style={{ color: textPrimary }}
        >
          {video.title}
        </p>
      )}
    </div>
  );
};

export const PortfolioTemplate = ({ portfolio, videos, services, brands, customColors, fonts, benefits, onContactClick, onSocialClick, onVideoPlay, onViewWorkClick }: TemplateProps) => {
  const { primaryColor, accentColor } = customColors;
  const { headingFont, bodyFont } = fonts;
  
  const defaultBenefits = [
    "Relatable, conversion-focused content",
    "Fast turnaround times",
    "Clear communication",
    "Content optimized for ads and organic",
  ];
  const displayBenefits = benefits && benefits.length > 0 ? benefits : defaultBenefits;

  // Fixed warm neutral palette - matching reference images exactly
  const pageBg = "#FAF6F3";
  const sectionAltBg = "#FFFFFF";
  const cardBg = "#FFFFFF";
  const textPrimary = "#1A1A1A";
  const textSecondary = "#4A4A4A";
  const textMuted = "#7A7A7A";
  const dividerColor = "#E8E4E0";

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: pageBg,
        fontFamily: bodyFont,
        color: textPrimary,
      }}
    >
      {/* Header Image Banner */}
      {portfolio.header_image_url && (
        <div className="w-full h-48 md:h-64 lg:h-72 relative overflow-hidden">
          <img 
            src={portfolio.header_image_url} 
            alt="Header banner" 
            className="w-full h-full object-cover"
          />
          <div 
            className="absolute inset-0"
            style={{ 
              background: `linear-gradient(to bottom, transparent 50%, ${pageBg} 100%)` 
            }}
          />
        </div>
      )}

      {/* Hero Section - Reduced padding */}
      <section className={`px-6 ${portfolio.header_image_url ? 'pt-0 -mt-16 relative z-10' : 'pt-12'} pb-12 md:pb-16`}>
        <div className="max-w-2xl mx-auto text-center">
          {/* Creator Photo - Large Rounded Rectangle */}
          {portfolio.avatar_url && (
            <div className="flex justify-center mb-6">
              <div 
                className="w-44 h-56 md:w-52 md:h-64 rounded-[2rem] overflow-hidden"
                style={{ 
                  boxShadow: `0 24px 48px -12px rgba(0,0,0,0.15), 0 0 0 1px ${dividerColor}`,
                }}
              >
                <img 
                  src={portfolio.avatar_url} 
                  alt={portfolio.display_name || "Creator"} 
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {/* Creator Name - Large elegant typography */}
          <h1 
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-3" 
            style={{ 
              fontFamily: headingFont, 
              color: textPrimary,
              letterSpacing: '-0.02em',
              lineHeight: 1.1,
            }}
          >
            {portfolio.display_name || "Your Name"}
          </h1>
          
          {/* Subtitle with location */}
          <p 
            className="text-lg md:text-xl mb-2 font-light"
            style={{ color: textMuted }}
          >
            UGC Creator {portfolio.tagline && <><span style={{ color: accentColor }}>•</span> {portfolio.tagline}</>}
          </p>

          {/* Location in hero */}
          {portfolio.location && (
            <p 
              className="flex items-center justify-center gap-1.5 text-sm mb-6"
              style={{ color: textMuted }}
            >
              <MapPin className="h-4 w-4" style={{ color: accentColor }} />
              {portfolio.location}
            </p>
          )}

          {/* Intro paragraph - uses header_bio for hero */}
          {portfolio.header_bio && (
            <p 
              className="text-base md:text-lg leading-relaxed max-w-xl mx-auto mb-8"
              style={{ color: textSecondary }}
            >
              {portfolio.header_bio}
            </p>
          )}

          {/* CTA Buttons - Pill style */}
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href="#work"
              onClick={() => onViewWorkClick?.()}
              className="inline-flex items-center justify-center px-8 py-3 rounded-full font-semibold text-base text-white transition-all duration-300 hover:scale-105"
              style={{ 
                backgroundColor: accentColor,
                boxShadow: `0 8px 24px -6px ${accentColor}60`,
              }}
            >
              View Work
            </a>
            {portfolio.email && (
              <a
                href="#contact"
                onClick={() => onContactClick?.()}
                className="inline-flex items-center justify-center px-8 py-3 rounded-full font-semibold text-base border-2 transition-all duration-300 hover:scale-105"
                style={{ 
                  borderColor: textPrimary, 
                  color: textPrimary,
                  backgroundColor: "transparent"
                }}
              >
                Contact Me
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Elegant Divider */}
      <div className="max-w-24 mx-auto">
        <div 
          className="h-px"
          style={{ backgroundColor: dividerColor }}
        />
      </div>

      {/* About Section - Reduced padding, removed location from stats */}
      <section className="px-6 py-12 md:py-16">
        <div className="max-w-3xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-8">
            <h2 
              className="text-2xl md:text-3xl font-bold mb-3"
              style={{ fontFamily: headingFont, letterSpacing: '-0.01em' }}
            >
              About Me
            </h2>
            <div 
              className="w-12 h-1 mx-auto rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          </div>
          
          {/* About Content */}
          <p 
            className="text-center text-base leading-relaxed mb-8 max-w-2xl mx-auto"
            style={{ color: textSecondary }}
          >
            {portfolio.bio || "I create authentic, conversion-focused UGC content that helps brands connect with their audience. My content style is relatable, engaging, and designed to drive results."}
          </p>

          {/* Stats Card - Without location */}
          <div 
            className="rounded-2xl p-6 md:p-8"
            style={{ 
              backgroundColor: cardBg,
              boxShadow: '0 4px 24px rgba(0,0,0,0.04)',
            }}
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {portfolio.instagram_handle && portfolio.instagram_followers && (
                <a 
                  href={getSocialUrl(portfolio.instagram_handle, 'instagram')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center group"
                  onClick={() => onSocialClick?.('instagram')}
                >
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 transition-transform group-hover:scale-105"
                    style={{ backgroundColor: `${accentColor}12` }}
                  >
                    <SiInstagram className="h-5 w-5" style={{ color: accentColor }} />
                  </div>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: textMuted }}>Instagram</p>
                  <p className="font-semibold" style={{ color: textPrimary }}>{formatNumber(portfolio.instagram_followers)}</p>
                </a>
              )}
              
              {portfolio.tiktok_handle && portfolio.tiktok_followers && (
                <a 
                  href={getSocialUrl(portfolio.tiktok_handle, 'tiktok')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center group"
                  onClick={() => onSocialClick?.('tiktok')}
                >
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 transition-transform group-hover:scale-105"
                    style={{ backgroundColor: `${accentColor}12` }}
                  >
                    <SiTiktok className="h-5 w-5" style={{ color: accentColor }} />
                  </div>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: textMuted }}>TikTok</p>
                  <p className="font-semibold" style={{ color: textPrimary }}>{formatNumber(portfolio.tiktok_followers)}</p>
                </a>
              )}
              
              {portfolio.youtube_handle && portfolio.youtube_subscribers && (
                <a 
                  href={getSocialUrl(portfolio.youtube_handle, 'youtube')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center group"
                  onClick={() => onSocialClick?.('youtube')}
                >
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 transition-transform group-hover:scale-105"
                    style={{ backgroundColor: `${accentColor}12` }}
                  >
                    <SiYoutube className="h-5 w-5" style={{ color: accentColor }} />
                  </div>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: textMuted }}>YouTube</p>
                  <p className="font-semibold" style={{ color: textPrimary }}>{formatNumber(portfolio.youtube_subscribers)}</p>
                </a>
              )}

              {portfolio.engagement_rate && (
                <div className="text-center">
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3"
                    style={{ backgroundColor: `${accentColor}12` }}
                  >
                    <span className="text-lg font-bold" style={{ color: accentColor }}>%</span>
                  </div>
                  <p className="text-xs uppercase tracking-widest mb-1" style={{ color: textMuted }}>Engagement</p>
                  <p className="font-semibold" style={{ color: textPrimary }}>{portfolio.engagement_rate}%</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Portfolio Grid Section - Reduced padding */}
      {videos.length > 0 && (
        <section id="work" className="px-6 py-12 md:py-16" style={{ backgroundColor: sectionAltBg }}>
          <div className="max-w-5xl mx-auto">
            {/* Section Header */}
            <div className="text-center mb-8">
              <h2 
                className="text-2xl md:text-3xl font-bold mb-3"
                style={{ fontFamily: headingFont, letterSpacing: '-0.01em' }}
              >
                Content Portfolio
              </h2>
              <div 
                className="w-12 h-1 mx-auto rounded-full mb-3"
                style={{ backgroundColor: accentColor }}
              />
              <p className="text-base" style={{ color: textMuted }}>A selection of my recent work</p>
            </div>
            
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {videos.slice(0, 6).map((video) => (
                <VideoCard 
                  key={video.id} 
                  video={video} 
                  accentColor={accentColor}
                  dividerColor={dividerColor}
                  textSecondary={textSecondary}
                  textPrimary={textPrimary}
                  onVideoPlay={onVideoPlay}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Services Section - Reduced padding */}
      {services.length > 0 && (
        <section className="px-6 py-12 md:py-16">
          <div className="max-w-3xl mx-auto">
            {/* Section Header */}
            <div className="text-center mb-8">
              <h2 
                className="text-2xl md:text-3xl font-bold mb-3"
                style={{ fontFamily: headingFont, letterSpacing: '-0.01em' }}
              >
                Services & Rates
              </h2>
              <div 
                className="w-12 h-1 mx-auto rounded-full"
                style={{ backgroundColor: accentColor }}
              />
            </div>
            
            <div className="space-y-3">
              {services.map((service) => (
                <div 
                  key={service.id} 
                  className="rounded-xl p-5 md:p-6 transition-shadow duration-300 hover:shadow-md"
                  style={{ 
                    backgroundColor: cardBg,
                    boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
                  }}
                >
                  <div className="flex flex-wrap justify-between items-start gap-3 mb-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold" style={{ color: textPrimary }}>
                        {service.title}
                      </h3>
                      {service.platform && (
                        <span 
                          className="text-xs font-semibold px-2.5 py-1 rounded-full"
                          style={{ backgroundColor: `${accentColor}12`, color: accentColor }}
                        >
                          {service.platform}
                        </span>
                      )}
                    </div>
                    <span 
                      className="text-lg font-bold"
                      style={{ color: service.is_contact_for_price ? accentColor : textPrimary }}
                    >
                      {service.is_contact_for_price ? "Contact for price" : service.price || "—"}
                    </span>
                  </div>
                  {service.description && (
                    <p className="text-sm leading-relaxed" style={{ color: textMuted }}>
                      {service.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Why Work With Me Section - Reduced padding */}
      <section className="px-6 py-12 md:py-16" style={{ backgroundColor: sectionAltBg }}>
        <div className="max-w-3xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-8">
            <h2 
              className="text-2xl md:text-3xl font-bold mb-3"
              style={{ fontFamily: headingFont, letterSpacing: '-0.01em' }}
            >
              Why Brands Work With Me
            </h2>
            <div 
              className="w-12 h-1 mx-auto rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayBenefits.map((benefit, idx) => (
              <div 
                key={idx} 
                className="flex items-center gap-3 p-4 rounded-xl"
                style={{ backgroundColor: `${accentColor}08` }}
              >
                <div 
                  className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${accentColor}18` }}
                >
                  <Check className="h-4 w-4" style={{ color: accentColor }} />
                </div>
                <span className="font-medium text-sm" style={{ color: textPrimary }}>{benefit}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Brand Collaborations - Logo Grid */}
      {brands.length > 0 && (
        <section className="px-6 py-12 md:py-16">
          <div className="max-w-4xl mx-auto text-center">
            {/* Section Header */}
            <div className="mb-8">
              <h2 
                className="text-2xl md:text-3xl font-bold mb-3"
                style={{ fontFamily: headingFont, letterSpacing: '-0.01em' }}
              >
                Brands I've Worked With
              </h2>
              <div 
                className="w-12 h-1 mx-auto rounded-full"
                style={{ backgroundColor: accentColor }}
              />
            </div>
            
            {/* Logo Grid */}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {brands.map((brand) => (
                <div 
                  key={brand.id} 
                  className="aspect-square rounded-xl flex items-center justify-center p-3 transition-shadow hover:shadow-md"
                  style={{ 
                    backgroundColor: cardBg,
                    border: `1px solid ${dividerColor}`,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                  }}
                  title={brand.brand_name}
                >
                  <BrandLogo
                    name={brand.brand_name}
                    website={brand.website}
                    logoUrl={brand.logo_url}
                    size="lg"
                    className="w-full h-full"
                    noBorder
                    square
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact Section - Reduced padding */}
      <section 
        id="contact"
        className="px-6 py-14 md:py-20"
        style={{ backgroundColor: sectionAltBg }}
      >
        <div className="max-w-xl mx-auto text-center">
          <h2 
            className="text-3xl md:text-4xl font-bold mb-4"
            style={{ fontFamily: headingFont, color: textPrimary, letterSpacing: '-0.02em' }}
          >
            Let's Work Together
          </h2>
          <p className="text-base mb-8" style={{ color: textMuted }}>
            Ready to create content that converts? Let's chat!
          </p>
          
          {portfolio.email && (
            <>
              <a
                href={`mailto:${portfolio.email}`}
                onClick={() => onContactClick?.()}
                className="inline-flex items-center justify-center gap-2 px-10 py-4 rounded-full text-white font-semibold text-base transition-all duration-300 hover:scale-105 mb-6"
                style={{ 
                  backgroundColor: accentColor,
                  boxShadow: `0 12px 32px -8px ${accentColor}50`,
                }}
              >
                <Mail className="h-5 w-5" />
                {portfolio.contact_button_text || "Get In Touch"}
              </a>
              
              <p className="text-sm mb-5" style={{ color: textMuted }}>
                {portfolio.email}
              </p>
            </>
          )}

        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 text-center" style={{ backgroundColor: pageBg }}>
        <p className="text-sm" style={{ color: textMuted }}>
          © {new Date().getFullYear()} {portfolio.display_name || "Creator Portfolio"}. All rights reserved.
        </p>
      </footer>
    </div>
  );
};