import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, RefreshCw, Globe, ExternalLink, Building2, MapPin, Tag } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Brand {
  id: string;
  name: string;
  website: string | null;
  category: string;
  region: string | null;
  logo_url: string | null;
}

const formatDomain = (url: string | null): string => {
  if (!url) return "—";
  try {
    const domain = new URL(url.startsWith("http") ? url : `https://${url}`).hostname;
    return domain.replace("www.", "");
  } catch {
    return url;
  }
};

const categories = [
  "All Categories",
  "Arts & Crafts",
  "Automotive",
  "Beauty & Cosmetics",
  "Computer & Software",
  "Education",
  "Entertainment",
  "Fashion & Apparel",
  "Food & Beverage",
  "Health & Wellness",
  "Home & Garden",
  "Pets",
  "Professional Services",
  "Real Estate",
  "Restaurants",
  "Retail",
  "Sports & Outdoors",
  "Technology",
  "Travel",
];

const regions = [
  "All Regions",
  "Global",
  "North America",
  "South America",
  "Europe",
  "Asia",
  "Australia & Oceania",
  "Middle East",
  "Africa",
];

export default function AdminBrandsDisplay() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [regionFilter, setRegionFilter] = useState("All Regions");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [stats, setStats] = useState({ total: 0, categories: 0, regions: 0 });
  
  const LIMIT = 50;

  const fetchStats = useCallback(async () => {
    try {
      const { count: total } = await supabase
        .from("lead_pool")
        .select("*", { count: "exact", head: true });

      // Get unique categories count
      const { data: categoryData } = await supabase
        .from("lead_pool")
        .select("category")
        .not("category", "is", null);
      
      const uniqueCategories = new Set(categoryData?.map(c => c.category) || []);
      
      // Get unique regions count
      const { data: regionData } = await supabase
        .from("lead_pool")
        .select("region")
        .not("region", "is", null);
      
      const uniqueRegions = new Set(regionData?.map(r => r.region) || []);

      setStats({
        total: total || 0,
        categories: uniqueCategories.size,
        regions: uniqueRegions.size,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, []);

  const fetchBrands = useCallback(async (pageToFetch: number, isReset = false) => {
    setIsLoading(true);
    try {
      const offset = (pageToFetch - 1) * LIMIT;

      let query = supabase
        .from("lead_pool")
        .select("id, name, website, category, region, logo_url")
        .order("created_at", { ascending: false })
        .range(offset, offset + LIMIT);

      if (searchQuery.trim()) {
        query = query.or(`name.ilike.%${searchQuery.trim()}%,website.ilike.%${searchQuery.trim()}%`);
      }

      if (categoryFilter !== "All Categories") {
        query = query.eq("category", categoryFilter);
      }

      if (regionFilter !== "All Regions") {
        query = query.eq("region", regionFilter);
      }

      const { data, error } = await query;

      if (error) throw error;

      const newBrands = data || [];
      setHasMore(newBrands.length > LIMIT);
      
      if (isReset) {
        setBrands(newBrands.slice(0, LIMIT));
      } else {
        setBrands(prev => [...prev, ...newBrands.slice(0, LIMIT)]);
      }
    } catch (error) {
      console.error("Error fetching brands:", error);
      toast.error("Failed to fetch brands");
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, categoryFilter, regionFilter]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Reset and fetch when filters change
  useEffect(() => {
    setPage(1);
    fetchBrands(1, true);
  }, [fetchBrands]);

  // Load more when page increases (but not on initial mount or filter changes)
  useEffect(() => {
    if (page > 1) {
      fetchBrands(page, false);
    }
  }, [page, fetchBrands]);

  const loadMore = () => {
    setPage(p => p + 1);
  };

  const handleRefresh = () => {
    setPage(1);
    fetchBrands(1, true);
    fetchStats();
  };

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card border border-border shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Brands</p>
                <p className="text-3xl font-bold text-foreground">{stats.total.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border border-border shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Tag className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Categories</p>
                <p className="text-3xl font-bold text-foreground">{stats.categories}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border border-border shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <MapPin className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Regions</p>
                <p className="text-3xl font-bold text-foreground">{stats.regions}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={regionFilter} onValueChange={setRegionFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Region" />
              </SelectTrigger>
              <SelectContent>
                {regions.map((reg) => (
                  <SelectItem key={reg} value={reg}>
                    {reg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Brands Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {brands.map((brand) => (
          <Card
            key={brand.id}
            className="bg-card border border-border shadow-sm hover:shadow-lg hover:border-primary/30 transition-all duration-300 cursor-pointer overflow-hidden"
          >
            <CardContent className="p-6 flex flex-col items-center text-center">
              {/* Large circular logo */}
              <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center mb-4 overflow-hidden">
                <BrandLogo
                  name={brand.name}
                  logoUrl={brand.logo_url}
                  website={brand.website}
                  size="lg"
                  className="w-full h-full"
                  noBorder
                  square
                />
              </div>

              {/* Brand name */}
              <h3 className="font-bold text-lg mb-1 truncate w-full text-foreground" title={brand.name}>
                {brand.name}
              </h3>

              {/* Website */}
              {brand.website ? (
                <a
                  href={brand.website.startsWith("http") ? brand.website : `https://${brand.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary text-sm mb-3 flex items-center gap-1 hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Globe className="h-3 w-3" />
                  {formatDomain(brand.website)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="text-muted-foreground/60 text-sm mb-3">No website</span>
              )}

              {/* Region badge */}
              <Badge className="bg-primary/10 text-primary border-0">
                {brand.region || "Global"}
              </Badge>
            </CardContent>
          </Card>
        ))}

        {/* Loading skeletons */}
        {isLoading &&
          brands.length === 0 &&
          Array.from({ length: 8 }).map((_, i) => (
            <Card key={`skeleton-${i}`} className="bg-muted border-0 overflow-hidden">
              <CardContent className="p-6 flex flex-col items-center">
                <Skeleton className="w-24 h-24 rounded-full mb-4" />
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2 mb-3" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </CardContent>
            </Card>
          ))}
      </div>

      {/* Empty state */}
      {!isLoading && brands.length === 0 && (
        <Card className="py-12">
          <CardContent className="flex flex-col items-center justify-center text-center">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No brands found</h3>
            <p className="text-muted-foreground">
              {searchQuery || categoryFilter !== "All Categories" || regionFilter !== "All Regions"
                ? "Try adjusting your search or filters"
                : "Add brands to the lead pool to see them here"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Load More */}
      {hasMore && brands.length > 0 && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={isLoading} className="min-w-[200px]">
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </>
            ) : (
              "Load More Brands"
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
