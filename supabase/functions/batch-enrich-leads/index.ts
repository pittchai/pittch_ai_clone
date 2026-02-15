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
        const delay = baseDelay * Math.pow(2, attempt);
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

  // Track execution time to avoid timeout
  const startTime = Date.now();
  const MAX_EXECUTION_TIME = 50000; // 50 seconds, leave 10s buffer

  try {
    const { 
      batchSize = 10, // Reduced from 25 to avoid timeouts
      delayMs = 1500, 
      refreshOlderThan = 7,
      forceRefresh = false 
    } = await req.json().catch(() => ({}));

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

    // Validate user authentication
    console.log("Validating admin authentication for batch lead enrichment");
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    
    if (authError || !user) {
      console.error("Auth validation failed:", authError?.message || "No user found");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create service role client for database operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    // Check if user has admin role
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: user.id,
      _role: "admin"
    });

    const { data: isSuperAdmin } = await supabase.rpc("has_role", {
      _user_id: user.id,
      _role: "super_admin"
    });

    if (!isAdmin && !isSuperAdmin) {
      console.error("User is not an admin:", user.id);
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Admin ${user.id} starting batch lead enrichment (batch: ${batchSize}, delay: ${delayMs}ms)`);

    // Get Logo.dev API key
    const logoDevApiKey = Deno.env.get("LOGO_DEV_API_KEY");
    if (!logoDevApiKey) {
      console.error("LOGO_DEV_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Logo.dev API not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate cutoff date for stale enrichments
    const cutoffDate = new Date(Date.now() - refreshOlderThan * 24 * 60 * 60 * 1000).toISOString();

    // Use RPC function to efficiently get only unenriched leads
    // This uses a LEFT JOIN to exclude already-enriched leads
    const { data: leadsToEnrich, error: leadsError } = await supabase.rpc("get_unenriched_leads", {
      batch_limit: batchSize,
      refresh_days: refreshOlderThan,
      force_all: forceRefresh
    });

    if (leadsError) {
      console.error("Error fetching unenriched leads:", leadsError);
      throw leadsError;
    }

    if (!leadsToEnrich || leadsToEnrich.length === 0) {
      // Get remaining count to confirm we're done
      const { count: totalWithWebsite } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .not("website", "is", null);

      const { count: totalEnriched } = await supabase
        .from("lead_enrichments")
        .select("id", { count: "exact", head: true })
        .gt("enriched_at", cutoffDate);

      const remaining = (totalWithWebsite || 0) - (totalEnriched || 0);

      console.log(`No unenriched leads found. Total with website: ${totalWithWebsite}, Enriched: ${totalEnriched}, Remaining: ${remaining}`);
      
      return new Response(
        JSON.stringify({ 
          enriched: 0, 
          failed: 0, 
          skipped: 0,
          remaining,
          message: remaining > 0 ? "No leads in current batch" : "All leads enriched" 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Processing ${leadsToEnrich.length} unenriched leads`);

    let enriched = 0;
    let failed = 0;
    let stoppedEarly = false;

    // Process each lead
    for (let i = 0; i < leadsToEnrich.length; i++) {
      // Check if we're approaching timeout
      const elapsed = Date.now() - startTime;
      if (elapsed > MAX_EXECUTION_TIME) {
        console.log(`⏱️ Timeout approaching at ${elapsed}ms, stopping early at ${i}/${leadsToEnrich.length} leads`);
        stoppedEarly = true;
        break;
      }

      const lead = leadsToEnrich[i];
      
      if (!lead.website) {
        failed++;
        continue;
      }

      // Clean domain for API call
      const cleanDomain = lead.website.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
      
      try {
        console.log(`[${i + 1}/${leadsToEnrich.length}] Enriching lead "${lead.name}" (${cleanDomain})`);
        
        const logoDevResponse = await fetchWithRetry(
          `https://api.logo.dev/describe/${cleanDomain}`,
          {
            headers: {
              "Authorization": `Bearer ${logoDevApiKey}`,
              "Content-Type": "application/json"
            }
          },
          3,
          1000
        );

        if (!logoDevResponse.ok) {
          console.warn(`Logo.dev API error for ${cleanDomain}: ${logoDevResponse.status}`);
          
          // Save basic enrichment even on failure
          await supabase
            .from("lead_enrichments")
            .upsert({
              lead_id: lead.id,
              domain: cleanDomain,
              enriched_at: new Date().toISOString()
            }, { onConflict: "lead_id" });
          
          failed++;
        } else {
          const logoData = await logoDevResponse.json();
          
          // Map Logo.dev response to our schema
          const enrichmentData = {
            lead_id: lead.id,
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

          const { error: upsertError } = await supabase
            .from("lead_enrichments")
            .upsert(enrichmentData, { onConflict: "lead_id" });

          if (upsertError) {
            console.error(`Error saving enrichment for ${lead.name}:`, upsertError);
            failed++;
          } else {
            console.log(`Successfully enriched: ${lead.name}`);
            enriched++;
          }
        }
      } catch (error) {
        console.error(`Error enriching lead ${lead.name}:`, error);
        failed++;
      }

      // Delay between API calls to avoid rate limiting (except for last item)
      if (i < leadsToEnrich.length - 1) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // Get remaining count
    const { count: totalWithWebsite } = await supabase
      .from("lead_pool")
      .select("id", { count: "exact", head: true })
      .not("website", "is", null);

    const { count: totalEnriched } = await supabase
      .from("lead_enrichments")
      .select("id", { count: "exact", head: true })
      .gt("enriched_at", cutoffDate);

    const remaining = (totalWithWebsite || 0) - (totalEnriched || 0);
    const executionTime = Date.now() - startTime;

    console.log(`✅ Batch complete in ${executionTime}ms: ${enriched} enriched, ${failed} failed, ${remaining} remaining${stoppedEarly ? ' (stopped early)' : ''}`);

    return new Response(
      JSON.stringify({ 
        enriched, 
        failed, 
        skipped: 0, // No more skipping - RPC only returns unenriched leads
        remaining,
        stoppedEarly,
        executionTimeMs: executionTime,
        message: `Enriched ${enriched} leads${stoppedEarly ? ' (stopped early due to timeout)' : ''}` 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in batch-enrich-leads function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
