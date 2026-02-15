import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Retry with exponential backoff
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  maxRetries = 3,
  baseDelay = 1000
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      
      // Don't retry on client errors (4xx) except 429 (rate limit)
      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
        return response;
      }
      
      // Retry on server errors (5xx) and rate limits (429)
      if (response.status === 429 || response.status >= 500) {
        const delay = baseDelay * Math.pow(2, attempt); // Exponential backoff: 1s, 2s, 4s
        console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms (status: ${response.status})`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      return response;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const delay = baseDelay * Math.pow(2, attempt);
      console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms (error: ${lastError.message})`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError || new Error("Max retries exceeded");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { brandId, domain } = await req.json();

    if (!brandId || !domain) {
      return new Response(
        JSON.stringify({ error: "brandId and domain are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get auth token
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    // Create client with user's auth for validation
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false }
    });

    // Validate user authentication using getUser()
    console.log("Validating user authentication for brand enrichment");
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    
    if (authError || !user) {
      console.error("Auth validation failed:", authError?.message || "No user found");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    const userId = user.id;
    
    // Create service role client for database operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    // Check if brand belongs to user's campaign
    const { data: brand, error: brandError } = await supabase
      .from("brands")
      .select("id, campaign_id, campaigns!inner(user_id)")
      .eq("id", brandId)
      .single();

    if (brandError || !brand) {
      return new Response(
        JSON.stringify({ error: "Brand not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if ((brand.campaigns as any).user_id !== userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized access to brand" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if enrichment already exists and is recent (within 7 days)
    const { data: existingEnrichment } = await supabase
      .from("brand_enrichments")
      .select("*")
      .eq("brand_id", brandId)
      .single();

    if (existingEnrichment) {
      const enrichedAt = new Date(existingEnrichment.enriched_at);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      
      if (enrichedAt > sevenDaysAgo) {
        console.log("Using cached enrichment data for brand:", brandId);
        return new Response(
          JSON.stringify({ enrichment: existingEnrichment, cached: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Clean domain for API call
    const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    
    const logoDevApiKey = Deno.env.get("LOGO_DEV_API_KEY");
    if (!logoDevApiKey) {
      console.error("LOGO_DEV_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Logo.dev API not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call Logo.dev Describe API with retry and exponential backoff
    console.log("Fetching enrichment data from Logo.dev for domain:", cleanDomain);
    
    let logoDevResponse: Response;
    try {
      logoDevResponse = await fetchWithRetry(
        `https://api.logo.dev/describe/${cleanDomain}`,
        {
          headers: {
            "Authorization": `Bearer ${logoDevApiKey}`,
            "Content-Type": "application/json"
          }
        },
        3, // maxRetries
        1000 // baseDelay (1 second)
      );
    } catch (retryError) {
      console.error("Logo.dev API failed after retries:", retryError);
      
      // Save basic enrichment on complete failure
      const basicEnrichment = {
        brand_id: brandId,
        domain: cleanDomain,
        enriched_at: new Date().toISOString()
      };

      const { data: savedBasic, error: saveError } = await supabase
        .from("brand_enrichments")
        .upsert(basicEnrichment, { onConflict: "brand_id" })
        .select()
        .single();

      if (saveError) {
        console.error("Error saving basic enrichment:", saveError);
      }

      return new Response(
        JSON.stringify({ enrichment: savedBasic || basicEnrichment, cached: false, partial: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!logoDevResponse.ok) {
      console.error("Logo.dev API error:", logoDevResponse.status, await logoDevResponse.text());
      
      // Still save basic enrichment with domain even if API fails
      const basicEnrichment = {
        brand_id: brandId,
        domain: cleanDomain,
        enriched_at: new Date().toISOString()
      };

      const { data: savedBasic, error: saveError } = await supabase
        .from("brand_enrichments")
        .upsert(basicEnrichment, { onConflict: "brand_id" })
        .select()
        .single();

      if (saveError) {
        console.error("Error saving basic enrichment:", saveError);
      }

      return new Response(
        JSON.stringify({ enrichment: savedBasic || basicEnrichment, cached: false, partial: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const logoData = await logoDevResponse.json();
    console.log("Logo.dev response:", JSON.stringify(logoData).substring(0, 500));

    // Map Logo.dev response to our schema
    const enrichmentData = {
      brand_id: brandId,
      domain: cleanDomain,
      description: logoData.description || null,
      industry: logoData.industry || null,
      founded_year: logoData.founded ? parseInt(logoData.founded) : null,
      employee_count: logoData.employees || null,
      country: logoData.country || null,
      headquarters: logoData.headquarters || null,
      social_facebook: logoData.socials?.facebook || null,
      social_instagram: logoData.socials?.instagram || null,
      social_twitter: logoData.socials?.twitter || logoData.socials?.x || null,
      social_linkedin: logoData.socials?.linkedin || null,
      social_tiktok: logoData.socials?.tiktok || null,
      social_youtube: logoData.socials?.youtube || null,
      social_pinterest: logoData.socials?.pinterest || null,
      brand_colors: logoData.colors || null,
      enriched_at: new Date().toISOString()
    };

    // Upsert enrichment data
    const { data: savedEnrichment, error: upsertError } = await supabase
      .from("brand_enrichments")
      .upsert(enrichmentData, { onConflict: "brand_id" })
      .select()
      .single();

    if (upsertError) {
      console.error("Error saving enrichment:", upsertError);
      return new Response(
        JSON.stringify({ error: "Failed to save enrichment data" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Successfully enriched brand:", brandId);

    return new Response(
      JSON.stringify({ enrichment: savedEnrichment, cached: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in enrich-brand function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
