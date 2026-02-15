import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

// Decision maker associated with a brand
export interface DecisionMaker {
  id: string;
  name: string | null;
  email: string | null;
  title: string | null;
}

export interface DirectoryBrand {
  id: string;
  name: string;
  website: string | null;
  category: string | null;
  region: string | null;
  logo_url: string | null;
  // Aggregated decision makers
  decisionMakers: DecisionMaker[];
  // Keep single decision maker for backward compatibility
  decision_maker_name: string | null;
  decision_maker_email: string | null;
  decision_maker_title: string | null;
  // Enrichment data
  description: string | null;
  social_instagram: string | null;
  social_tiktok: string | null;
  social_twitter: string | null;
  social_linkedin: string | null;
  social_facebook: string | null;
  social_youtube: string | null;
}

// Raw row from lead_pool (before grouping)
interface RawLeadRow {
  id: string;
  name: string;
  website: string | null;
  category: string | null;
  region: string | null;
  logo_url: string | null;
  decision_maker_name: string | null;
  decision_maker_email: string | null;
  decision_maker_title: string | null;
  lead_enrichments: any;
}

interface UseBrandsDirectoryOptions {
  searchQuery?: string;
  category?: string;
  region?: string;
  limit?: number;
  enabled?: boolean;
}

interface UseBrandsDirectoryReturn {
  brands: DirectoryBrand[];
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  page: number;
  setPage: (page: number) => void;
  loadMore: () => void;
  refetch: () => void;
  totalCount: number;
}

// Clean website URL for consistent grouping
const cleanWebsite = (url: string | null): string | null => {
  if (!url) return null;
  return url
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "")
    .split("/")[0]; // Get just the domain
};

// Group raw lead rows by website/name to deduplicate brands
const groupBrandsByWebsite = (rows: RawLeadRow[]): DirectoryBrand[] => {
  const grouped = new Map<string, DirectoryBrand>();

  for (const row of rows) {
    const cleanedUrl = cleanWebsite(row.website);
    // Use cleaned website as key, fallback to name if no website
    const key = cleanedUrl || row.name.toLowerCase().trim();

    if (!grouped.has(key)) {
      // First occurrence - create the brand entry
      const enrichment = row.lead_enrichments;
      grouped.set(key, {
        id: row.id,
        name: row.name,
        website: row.website,
        category: row.category,
        region: row.region,
        logo_url: row.logo_url,
        decisionMakers: [],
        decision_maker_name: row.decision_maker_name,
        decision_maker_email: row.decision_maker_email,
        decision_maker_title: row.decision_maker_title,
        description: enrichment?.[0]?.description || enrichment?.description || null,
        social_instagram: enrichment?.[0]?.social_instagram || enrichment?.social_instagram || null,
        social_tiktok: enrichment?.[0]?.social_tiktok || enrichment?.social_tiktok || null,
        social_twitter: enrichment?.[0]?.social_twitter || enrichment?.social_twitter || null,
        social_linkedin: enrichment?.[0]?.social_linkedin || enrichment?.social_linkedin || null,
        social_facebook: enrichment?.[0]?.social_facebook || enrichment?.social_facebook || null,
        social_youtube: enrichment?.[0]?.social_youtube || enrichment?.social_youtube || null,
      });
    }

    // Add decision maker to the group if they have any data
    if (row.decision_maker_name || row.decision_maker_email) {
      const existing = grouped.get(key)!;
      // Check if this decision maker is already added (by email)
      const alreadyExists = existing.decisionMakers.some(
        dm => dm.email && dm.email === row.decision_maker_email
      );
      if (!alreadyExists) {
        existing.decisionMakers.push({
          id: row.id,
          name: row.decision_maker_name,
          email: row.decision_maker_email,
          title: row.decision_maker_title,
        });
      }
    }
  }

  return Array.from(grouped.values());
};

// Shuffle array using Fisher-Yates algorithm
const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const useBrandsDirectory = ({
  searchQuery = "",
  category = "",
  region = "",
  limit = 20,
  enabled = true,
}: UseBrandsDirectoryOptions = {}): UseBrandsDirectoryReturn => {
  // Fetch more rows than limit to account for grouping reducing count
  const fetchLimit = Math.ceil(limit * 2.5);
  const [brands, setBrands] = useState<DirectoryBrand[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchBrands = useCallback(async (pageNum: number, isReset: boolean = false) => {
    if (!enabled) return;

    // Set loading immediately before async operations
    setIsLoading(true);
    setError(null);

    try {
      const offset = (pageNum - 1) * fetchLimit;

      // Build the base query for lead_pool with left join to lead_enrichments
      // Fetch more rows than needed to account for grouping
      let query = supabase
        .from("lead_pool")
        .select(`
          id,
          name,
          website,
          category,
          region,
          logo_url,
          decision_maker_name,
          decision_maker_email,
          decision_maker_title,
          lead_enrichments!left (
            description,
            social_instagram,
            social_tiktok,
            social_twitter,
            social_linkedin,
            social_facebook,
            social_youtube
          )
        `, { count: "exact" })
        .range(offset, offset + fetchLimit - 1);

      // Apply search filter
      if (searchQuery.trim()) {
        query = query.or(`name.ilike.%${searchQuery}%,website.ilike.%${searchQuery}%`);
      }

      // Apply category filter
      if (category) {
        query = query.eq("category", category);
      }

      // Apply region filter
      if (region) {
        query = query.eq("region", region);
      }

      const { data, error: fetchError, count } = await query;

      if (fetchError) throw fetchError;

      // Group brands by website to deduplicate, then shuffle for random order
      const groupedBrands = shuffleArray(groupBrandsByWebsite((data || []) as RawLeadRow[]));

      if (isReset) {
        setBrands(groupedBrands);
      } else {
        // When appending, we need to merge with existing brands to handle
        // decision makers that might span page boundaries
        setBrands(prev => {
          const allRows = [...prev];
          for (const newBrand of groupedBrands) {
            const cleanedUrl = cleanWebsite(newBrand.website);
            const key = cleanedUrl || newBrand.name.toLowerCase().trim();
            
            const existingIndex = allRows.findIndex(b => {
              const existingKey = cleanWebsite(b.website) || b.name.toLowerCase().trim();
              return existingKey === key;
            });

            if (existingIndex >= 0) {
              // Merge decision makers
              const existing = allRows[existingIndex];
              for (const dm of newBrand.decisionMakers) {
                const alreadyExists = existing.decisionMakers.some(
                  edm => edm.email && edm.email === dm.email
                );
                if (!alreadyExists) {
                  existing.decisionMakers.push(dm);
                }
              }
            } else {
              allRows.push(newBrand);
            }
          }
          return allRows;
        });
      }

      setTotalCount(count || 0);
      // hasMore based on whether we got a full page of raw results
      setHasMore((data?.length || 0) === fetchLimit);
    } catch (err: any) {
      console.error("Error fetching brands:", err);
      setError(err.message || "Failed to fetch brands");
    } finally {
      setIsLoading(false);
    }
  }, [enabled, fetchLimit, searchQuery, category, region]);

  // Reset and refetch when filters change
  useEffect(() => {
    setPage(1);
    setBrands([]);
    setHasMore(true);
    fetchBrands(1, true);
  }, [searchQuery, category, region, enabled]);

  // Load more when page changes (but not on initial load)
  useEffect(() => {
    if (page > 1) {
      fetchBrands(page, false);
    }
  }, [page]);

  const loadMore = useCallback(() => {
    if (!isLoading && hasMore) {
      setPage(prev => prev + 1);
    }
  }, [isLoading, hasMore]);

  const refetch = useCallback(() => {
    setPage(1);
    setBrands([]);
    setHasMore(true);
    fetchBrands(1, true);
  }, [fetchBrands]);

  return {
    brands,
    isLoading,
    error,
    hasMore,
    page,
    setPage,
    loadMore,
    refetch,
    totalCount,
  };
};
