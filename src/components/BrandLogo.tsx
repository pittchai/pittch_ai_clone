import { useState, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { ImageOff } from 'lucide-react';

interface BrandLogoProps {
  name: string;
  logoUrl?: string | null;
  website?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  showStatus?: boolean;
  noBorder?: boolean;
  square?: boolean;
}

const sizeClasses = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 sm:w-12 sm:h-12 text-lg sm:text-xl',
  lg: 'w-14 h-14 sm:w-16 sm:h-16 text-xl sm:text-2xl',
};

// Logo URL cache - persists in localStorage, memory fallback
const LOGO_CACHE_KEY = 'pittch_logo_cache';
const LOGO_CACHE_MAX_SIZE = 500;

// In-memory cache for faster lookups
let memoryCache: Map<string, string | null> = new Map();

// Load cache from localStorage on init
function loadCache(): void {
  try {
    const cached = localStorage.getItem(LOGO_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, string | null>;
      memoryCache = new Map(Object.entries(parsed));
    }
  } catch {
    memoryCache = new Map();
  }
}

// Initialize cache
loadCache();

// Save cache to localStorage (debounced)
let saveCacheTimeout: ReturnType<typeof setTimeout> | null = null;
function saveCache(): void {
  if (saveCacheTimeout) clearTimeout(saveCacheTimeout);
  saveCacheTimeout = setTimeout(() => {
    try {
      // Limit cache size
      if (memoryCache.size > LOGO_CACHE_MAX_SIZE) {
        const entries = Array.from(memoryCache.entries());
        memoryCache = new Map(entries.slice(-LOGO_CACHE_MAX_SIZE));
      }
      localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(Object.fromEntries(memoryCache)));
    } catch { /* ignore storage errors */ }
  }, 1000);
}

function getCachedLogoUrl(cacheKey: string): string | null | undefined {
  return memoryCache.get(cacheKey);
}

function setCachedLogoUrl(cacheKey: string, url: string | null): void {
  memoryCache.set(cacheKey, url);
  saveCache();
}

// Derive domain from website URL or brand name
function deriveDomain(website?: string | null, name?: string): string | null {
  // If we have a website, extract the domain
  if (website) {
    try {
      const url = new URL(website.startsWith('http') ? website : `https://${website}`);
      return url.hostname.replace('www.', '');
    } catch {
      // Fall through to name-based derivation
    }
  }
  
  // Derive from brand name (e.g., "Elizabeth Arden" -> "elizabetharden.com")
  if (name) {
    const cleaned = name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '')
      .trim();
    if (cleaned) {
      return `${cleaned}.com`;
    }
  }
  
  return null;
}

// Get API keys from environment
const BRANDFETCH_CLIENT_ID = import.meta.env.VITE_BRANDFETCH_CLIENT_ID;
const LOGO_DEV_API_KEY = import.meta.env.VITE_LOGO_DEV_API_KEY;

export default function BrandLogo({ 
  name, 
  logoUrl, 
  website,
  size = 'md',
  className,
  showStatus = false,
  noBorder = false,
  square = false
}: BrandLogoProps) {
  const [currentFallbackIndex, setCurrentFallbackIndex] = useState(0);
  const [imageError, setImageError] = useState(false);

  // Check if logo is explicitly marked as not found
  const isNoLogo = logoUrl === 'none';
  
  // Only use actual logo URL if it's not the "none" marker
  const storedLogoUrl = logoUrl && logoUrl !== 'none' ? logoUrl : null;
  
  const domain = deriveDomain(website, name);
  
  // Cache key based on domain (most reliable)
  const cacheKey = domain || name.toLowerCase().replace(/\s+/g, '-');
  
  // Check cache first for this domain
  const cachedUrl = useMemo(() => getCachedLogoUrl(cacheKey), [cacheKey]);

  // Build fallback chain (memoized to avoid recalculations)
  const fallbackUrls = useMemo((): string[] => {
    const urls: string[] = [];
    
    // If we have a cached successful URL for this domain, use it first
    if (cachedUrl) {
      urls.push(cachedUrl);
    }
    
    // First priority: stored logo URL
    if (storedLogoUrl && storedLogoUrl !== cachedUrl) {
      urls.push(storedLogoUrl);
    }
    
    if (domain) {
      // Second priority: Logo.dev (if API key is configured) - YOUR PAID PLAN
      if (LOGO_DEV_API_KEY) {
        const logoDevUrl = `https://img.logo.dev/${domain}?token=${LOGO_DEV_API_KEY}&size=200&format=png`;
        if (logoDevUrl !== cachedUrl) urls.push(logoDevUrl);
      }
      
      // Third priority: Brandfetch (if client ID is configured)
      if (BRANDFETCH_CLIENT_ID) {
        const brandfetchUrl = `https://cdn.brandfetch.io/${domain}?c=${BRANDFETCH_CLIENT_ID}`;
        if (brandfetchUrl !== cachedUrl) urls.push(brandfetchUrl);
      }
      
      // Fourth priority: Unavatar
      const unavatarUrl = `https://unavatar.io/${domain}?fallback=false`;
      if (unavatarUrl !== cachedUrl) urls.push(unavatarUrl);
      
      // Fifth priority: Google Favicon
      const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
      if (faviconUrl !== cachedUrl) urls.push(faviconUrl);
    }
    
    return urls;
  }, [storedLogoUrl, domain, cachedUrl]);

  // Reset error states when relevant props change
  useEffect(() => {
    setCurrentFallbackIndex(0);
    setImageError(false);
  }, [logoUrl, website, name]);

  const currentUrl = fallbackUrls[currentFallbackIndex];
  const showImage = currentUrl && !imageError && !isNoLogo;

  const handleImageLoad = () => {
    // Cache the successful URL for this domain
    if (currentUrl && cacheKey) {
      setCachedLogoUrl(cacheKey, currentUrl);
    }
  };

  const handleImageError = () => {
    // Try next fallback in the chain
    if (currentFallbackIndex < fallbackUrls.length - 1) {
      setCurrentFallbackIndex(prev => prev + 1);
    } else {
      // All fallbacks exhausted - cache the failure
      if (cacheKey) {
        setCachedLogoUrl(cacheKey, null);
      }
      setImageError(true);
    }
  };

  // Determine if we have a working logo for status indicator
  const hasWorkingLogo = showImage && currentFallbackIndex < fallbackUrls.length;

  return (
    <div 
      className={cn(
        "flex items-center justify-center font-semibold shrink-0 overflow-hidden relative",
        !square && "rounded-full",
        sizeClasses[size],
        showImage ? cn("bg-white", !noBorder && "border border-border") : isNoLogo ? "bg-muted/50" : "bg-primary/10",
        className
      )}
      title={isNoLogo ? "No logo found" : hasWorkingLogo ? "Logo available" : "Pending"}
    >
      {showImage ? (
        <img
          src={currentUrl}
          alt={`${name} logo`}
          className="w-full h-full object-contain p-1"
          onLoad={handleImageLoad}
          onError={handleImageError}
          loading="lazy"
          decoding="async"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : isNoLogo || imageError ? (
        <ImageOff className="w-1/2 h-1/2 text-muted-foreground/50" />
      ) : (
        <span className="text-primary">
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      
      {/* Status indicator dot */}
      {showStatus && (
        <div 
          className={cn(
            "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-background",
            hasWorkingLogo ? "bg-green-500" : (isNoLogo || imageError) ? "bg-red-400" : "bg-yellow-400"
          )}
          title={hasWorkingLogo ? "Has logo" : (isNoLogo || imageError) ? "Not found" : "Pending"}
        />
      )}
    </div>
  );
}
