import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface BrandEnrichment {
  id: string;
  lead_id?: string;
  brand_id?: string;
  domain: string | null;
  description: string | null;
  industry: string | null;
  founded_year: number | null;
  employee_count: string | null;
  country: string | null;
  headquarters: string | null;
  social_facebook: string | null;
  social_instagram: string | null;
  social_twitter: string | null;
  social_linkedin: string | null;
  social_tiktok: string | null;
  social_youtube: string | null;
  social_pinterest: string | null;
  brand_colors: string[] | null;
  enriched_at: string;
  created_at: string;
}

export interface DecisionMaker {
  id: string;
  brand_id: string;
  name: string;
  title: string | null;
  email: string | null;
  linkedin_url: string | null;
  location: string | null;
  is_primary: boolean;
  created_at: string;
}

interface UseBrandEnrichmentResult {
  enrichment: BrandEnrichment | null;
  decisionMakers: DecisionMaker[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useBrandEnrichment(brandId: string | null): UseBrandEnrichmentResult {
  const [enrichment, setEnrichment] = useState<BrandEnrichment | null>(null);
  const [decisionMakers, setDecisionMakers] = useState<DecisionMaker[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!brandId) return;

    setIsLoading(true);
    setError(null);

    try {
      let foundEnrichment = false;

      // FIRST: Try direct lead_enrichments lookup (for directory brands from lead_pool)
      const { data: directLeadEnrichment, error: directError } = await supabase
        .from("lead_enrichments")
        .select("*")
        .eq("lead_id", brandId)
        .maybeSingle();

      if (!directError && directLeadEnrichment) {
        setEnrichment(directLeadEnrichment as BrandEnrichment);
        foundEnrichment = true;
      }

      // SECOND: If not found, try through brands table (for campaign brands)
      if (!foundEnrichment) {
        const { data: brandData } = await supabase
          .from("brands")
          .select("website")
          .eq("id", brandId)
          .single();

        const website = brandData?.website;

        // Try to find enrichment from lead_enrichments via lead_pool website match
        if (website) {
          const cleanWebsite = website.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0].toLowerCase();
          
          // Find lead with matching website
          const { data: leadData } = await supabase
            .from("lead_pool")
            .select("id")
            .or(`website.ilike.%${cleanWebsite}%`)
            .limit(1)
            .maybeSingle();

          if (leadData?.id) {
            // Get enrichment from lead_enrichments
            const { data: leadEnrichment, error: leadEnrichError } = await supabase
              .from("lead_enrichments")
              .select("*")
              .eq("lead_id", leadData.id)
              .maybeSingle();

            if (!leadEnrichError && leadEnrichment) {
              setEnrichment(leadEnrichment as BrandEnrichment);
              foundEnrichment = true;
            }
          }
        }

        // Fallback: check brand_enrichments (for backwards compatibility)
        if (!foundEnrichment) {
          const { data: brandEnrichmentData, error: brandEnrichError } = await supabase
            .from("brand_enrichments")
            .select("*")
            .eq("brand_id", brandId)
            .maybeSingle();

          if (!brandEnrichError && brandEnrichmentData) {
            setEnrichment(brandEnrichmentData as BrandEnrichment);
          }
        }
      }

      // Fetch decision makers
      const { data: dmData, error: dmError } = await supabase
        .from("brand_decision_makers")
        .select("*")
        .eq("brand_id", brandId)
        .order("is_primary", { ascending: false });

      if (dmError) {
        console.error("Error fetching decision makers:", dmError);
      } else {
        setDecisionMakers((dmData || []) as DecisionMaker[]);
      }
    } catch (err) {
      console.error("Error in useBrandEnrichment:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch brand data");
    } finally {
      setIsLoading(false);
    }
  }, [brandId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    enrichment,
    decisionMakers,
    isLoading,
    error,
    refresh: fetchData
  };
}
