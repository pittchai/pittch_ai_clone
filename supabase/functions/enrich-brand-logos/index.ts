import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Derive a domain from a brand name
function deriveDomainFromName(brandName: string): string {
  // Clean the brand name: lowercase, remove special chars, replace spaces
  const cleaned = brandName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '')
    .trim();
  
  return `${cleaned}.com`;
}

// Helper to get logo URL from domain using Logo.dev API
function getLogoDevUrl(domain: string, apiKey: string): string {
  // Logo.dev provides high-quality brand logos
  // The token is passed as a query parameter for authenticated requests
  return `https://img.logo.dev/${domain}?token=${apiKey}&size=200&format=png`;
}

// Fallback: Get logo URL from Unavatar.io (free, no API key)
function getUnavatarUrl(domain: string): string {
  return `https://unavatar.io/${domain}?fallback=false`;
}

// Extract domain from website URL
function extractDomain(website: string): string | null {
  try {
    let domain = website
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .toLowerCase()
      .trim();
    return domain || null;
  } catch {
    return null;
  }
}

// Check if a logo URL is valid by making a HEAD request
async function isLogoValid(logoUrl: string, domain: string): Promise<boolean> {
  try {
    const response = await fetch(logoUrl, { 
      method: 'HEAD',
      redirect: 'follow'
    });
    
    if (!response.ok) {
      console.log(`No logo found for ${domain} (status: ${response.status})`);
      return false;
    }
    
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      console.log(`Invalid content type for ${domain}: ${contentType}`);
      return false;
    }
    
    // Check content length to filter out placeholder images
    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength) < 1000) {
      console.log(`Logo too small for ${domain} (${contentLength} bytes), likely placeholder`);
      return false;
    }
    
    return true;
  } catch (error) {
    console.log(`Error validating logo for ${domain}:`, error);
    return false;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const logoDevApiKey = Deno.env.get('LOGO_DEV_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!logoDevApiKey) {
      console.warn('LOGO_DEV_API_KEY not configured, will use Unavatar fallback only');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !userData.user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin
    const { data: isAdmin } = await supabase.rpc('has_role', {
      _user_id: userData.user.id,
      _role: 'admin'
    });

    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { table = 'lead_pool', batchSize = 50, validateLogos = true } = await req.json();

    // Validate table parameter
    if (table !== 'lead_pool' && table !== 'brands') {
      return new Response(
        JSON.stringify({ error: 'Invalid table. Must be lead_pool or brands' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Enriching logos for table: ${table}, batch size: ${batchSize}, validate: ${validateLogos}, using Logo.dev: ${!!logoDevApiKey}`);

    // Fetch leads without logo_url (excluding those marked as 'none' which means no logo found)
    const { data: leads, error: fetchError } = await supabase
      .from(table)
      .select('id, name, website, logo_url')
      .is('logo_url', null)
      .limit(batchSize);

    if (fetchError) {
      console.error('Fetch error:', fetchError);
      throw fetchError;
    }

    if (!leads || leads.length === 0) {
      // Get total count of leads without logos
      const { count: totalWithoutLogos } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true })
        .is('logo_url', null);

      return new Response(
        JSON.stringify({ 
          message: 'No leads need logo enrichment',
          enriched: 0,
          failed: 0,
          remaining: totalWithoutLogos || 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${leads.length} leads to process`);

    let enrichedCount = 0;
    let failedCount = 0;

    // Process leads sequentially to avoid rate limiting
    for (const lead of leads) {
      let domain: string | null = null;
      let derivedWebsite: string | null = null;

      // Try to get domain from existing website
      if (lead.website) {
        domain = extractDomain(lead.website);
      }

      // If no website, derive from brand name
      if (!domain && lead.name) {
        domain = deriveDomainFromName(lead.name);
        derivedWebsite = `https://${domain}`;
        console.log(`Derived domain for "${lead.name}": ${domain}`);
      }

      if (!domain) {
        console.log(`No domain for lead ${lead.id} (${lead.name})`);
        failedCount++;
        continue;
      }

      // Try Logo.dev first if API key is available, then fallback to Unavatar
      let logoUrl: string | null = null;
      let isValid = false;

      // Try Logo.dev first (higher quality)
      if (logoDevApiKey) {
        const logoDevUrl = getLogoDevUrl(domain, logoDevApiKey);
        if (validateLogos) {
          isValid = await isLogoValid(logoDevUrl, domain);
          if (isValid) {
            logoUrl = logoDevUrl;
            console.log(`Logo.dev found logo for ${domain}`);
          }
        } else {
          logoUrl = logoDevUrl;
          isValid = true;
        }
      }

      // Fallback to Unavatar if Logo.dev didn't work
      if (!logoUrl) {
        const unavatarUrl = getUnavatarUrl(domain);
        if (validateLogos) {
          isValid = await isLogoValid(unavatarUrl, domain);
          if (isValid) {
            logoUrl = unavatarUrl;
            console.log(`Unavatar found logo for ${domain}`);
          }
        } else {
          logoUrl = unavatarUrl;
          isValid = true;
        }
      }

      // If no valid logo found, mark as processed
      if (!logoUrl || !isValid) {
        console.log(`No valid logo for ${domain} (${lead.name})`);
        // Mark as processed with "none" to prevent re-querying
        await supabase
          .from(table)
          .update({ logo_url: 'none' })
          .eq('id', lead.id);
        failedCount++;
        continue;
      }

      // Build update object
      const updateData: Record<string, string> = { logo_url: logoUrl };
      
      // Also update website if we derived it
      if (derivedWebsite && !lead.website) {
        updateData.website = derivedWebsite;
      }

      const { error: updateError } = await supabase
        .from(table)
        .update(updateData)
        .eq('id', lead.id);

      if (updateError) {
        console.error(`Failed to update ${lead.id}:`, updateError);
        failedCount++;
      } else {
        console.log(`Enriched: ${lead.name} -> ${logoUrl}`);
        enrichedCount++;
      }
    }

    // Count remaining leads without logos
    const { count: remainingCount } = await supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .is('logo_url', null);

    console.log(`Enriched ${enrichedCount} leads, ${failedCount} failed, ${remainingCount} remaining`);

    return new Response(
      JSON.stringify({ 
        message: `Enriched ${enrichedCount} leads, ${failedCount} failed`,
        enriched: enrichedCount,
        failed: failedCount,
        remaining: remainingCount || 0
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error enriching logos:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to enrich logos';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
