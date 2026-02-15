import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BrandLead {
  name: string;
  website: string;
  decision_maker_name: string | null;
  decision_maker_title: string | null;
  decision_maker_email: string | null;
  region: string;
  logo_url: string | null;
}

// Helper to get logo URL from domain
function getLogoUrl(website: string): string | null {
  try {
    const url = new URL(website);
    const domain = url.hostname.replace('www.', '');
    return `https://logo.clearbit.com/${domain}`;
  } catch {
    return null;
  }
}

async function getLeadsFromPool(
  supabase: any,
  categories: string[],
  region: string,
  campaignId: string
): Promise<{ leads: any[]; source: string; totalAvailable: number; hasMore: boolean }> {
  const BATCH_SIZE = 1000;
  console.log(`Fetching ALL leads from lead_pool for categories: ${categories.join(', ')}, region: ${region}`);
  
  // Get ALL existing brand websites for this campaign to filter duplicates
  const { data: existingBrands } = await supabase
    .from('brands')
    .select('website')
    .eq('campaign_id', campaignId);
  
  const existingWebsites = new Set(
    (existingBrands || [])
      .map((b: any) => b.website?.toLowerCase())
      .filter(Boolean)
  );
  
  console.log(`Campaign already has ${existingWebsites.size} brands`);

  // Helper to build query with filters
  const buildFilteredQuery = (baseQuery: any) => {
    let q = baseQuery;
    if (categories.length === 1) {
      q = q.ilike('category', `%${categories[0]}%`);
    } else if (categories.length > 1) {
      const categoryFilters = categories.map(cat => `category.ilike.%${cat}%`).join(',');
      q = q.or(categoryFilters);
    }
    if (region && region !== 'Global') {
      q = q.or(`region.eq.${region},region.eq.Global`);
    }
    return q;
  };

  // First, get the total count
  const countQuery = buildFilteredQuery(
    supabase.from('lead_pool').select('*', { count: 'exact', head: true })
  );
  const { count: totalCount } = await countQuery;
  
  console.log(`Total leads matching filters: ${totalCount}`);
  
  if (!totalCount || totalCount === 0) {
    return { leads: [], source: 'database', totalAvailable: 0, hasMore: false };
  }

  // Fetch all leads in batches to overcome the 1000 row limit
  let allLeads: any[] = [];
  let offset = 0;
  
  while (offset < totalCount) {
    const batchQuery = buildFilteredQuery(
      supabase.from('lead_pool').select('*')
    ).range(offset, offset + BATCH_SIZE - 1);
    
    const { data: batchData, error } = await batchQuery;
    
    if (error) {
      console.error('Batch query error:', error);
      break;
    }
    
    if (!batchData || batchData.length === 0) break;
    
    allLeads = [...allLeads, ...batchData];
    offset += BATCH_SIZE;
    
    console.log(`Fetched batch: ${batchData.length} leads, total so far: ${allLeads.length}`);
  }
  
  console.log(`Total leads fetched from pool: ${allLeads.length}`);
  
  // Filter out duplicates already in campaign - return ALL fresh leads
  const freshLeads = allLeads.filter(
    (lead: any) => !existingWebsites.has(lead.website?.toLowerCase())
  );
  
  console.log(`Fresh leads after filtering duplicates: ${freshLeads.length}`);
  
  return { 
    leads: freshLeads, 
    source: 'database',
    totalAvailable: freshLeads.length,
    hasMore: false
  };
}

async function discoverLeadsViaFirecrawl(
  firecrawlApiKey: string,
  lovableApiKey: string,
  category: string,
  region: string,
  count: number
): Promise<BrandLead[]> {
  console.log(`Discovering ${count} leads via Firecrawl for ${category}`);
  
  // Build search query for Firecrawl
  const regionQuery = region === 'Global' ? '' : ` ${region}`;
  const searchQuery = `${category} brands companies${regionQuery} marketing contact partnership`;
  
  console.log('Firecrawl search query:', searchQuery);

  // Step 1: Use Firecrawl search to find real brand websites
  const searchResponse = await fetch('https://api.firecrawl.dev/v1/search', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${firecrawlApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: searchQuery,
      limit: count * 2,
      scrapeOptions: {
        formats: ['markdown'],
      },
    }),
  });

  if (!searchResponse.ok) {
    const errorData = await searchResponse.text();
    console.error('Firecrawl search error:', searchResponse.status, errorData);
    throw new Error(`Firecrawl search failed: ${searchResponse.status}`);
  }

  const searchData = await searchResponse.json();
  console.log('Firecrawl search results:', searchData.data?.length || 0, 'results');

  if (!searchData.success || !searchData.data || searchData.data.length === 0) {
    console.log('No search results from Firecrawl');
    return [];
  }

  // Step 2: Extract initial brand info from search results
  const searchResults = searchData.data.slice(0, count);
  const brandLeads: BrandLead[] = [];
  const brandDomains = new Set<string>();

  for (const result of searchResults) {
    if (!result.url) continue;
    
    try {
      const url = new URL(result.url);
      const domain = url.hostname.replace('www.', '').toLowerCase();
      
      const skipDomains = ['linkedin.com', 'facebook.com', 'instagram.com', 'twitter.com', 'tiktok.com', 
        'youtube.com', 'wikipedia.org', 'forbes.com', 'bloomberg.com', 'crunchbase.com', 'yelp.com',
        'amazon.com', 'ebay.com', 'reddit.com', 'medium.com', 'substack.com'];
      if (skipDomains.some(skip => domain.includes(skip))) continue;
      
      if (brandDomains.has(domain)) continue;
      brandDomains.add(domain);
      
      const brandName = result.title?.split(/[|\-–—]/)[0]?.trim() || 
        domain.split('.')[0].charAt(0).toUpperCase() + domain.split('.')[0].slice(1);
      
      const website = `https://${domain}`;
      brandLeads.push({
        name: brandName,
        website,
        decision_maker_name: null,
        decision_maker_title: null,
        decision_maker_email: null,
        region: region,
        logo_url: getLogoUrl(website),
      });
    } catch (e) {
      continue;
    }
  }

  console.log(`Found ${brandLeads.length} initial brand websites`);

  // Step 3: Crawl contact/about pages for each brand to find decision-makers
  const enhancedLeads: BrandLead[] = [];
  const crawlBatchSize = 3;

  for (let i = 0; i < brandLeads.length && enhancedLeads.length < count; i += crawlBatchSize) {
    const batch = brandLeads.slice(i, i + crawlBatchSize);
    
    const crawlPromises = batch.map(async (brand) => {
      try {
        const domain = brand.website;
        const contactPaths = ['/contact', '/contact-us', '/about', '/about-us', '/team', '/our-team', '/leadership'];
        let contactContent = '';
        let foundContactPage = false;
        
        for (const path of contactPaths) {
          if (foundContactPage) break;
          
          try {
            const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${firecrawlApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                url: `${domain}${path}`,
                formats: ['markdown'],
                onlyMainContent: true,
                timeout: 10000,
              }),
            });
            
            if (scrapeResponse.ok) {
              const scrapeData = await scrapeResponse.json();
              if (scrapeData.success && scrapeData.data?.markdown) {
                contactContent += `\n--- ${path} page ---\n${scrapeData.data.markdown.substring(0, 2000)}`;
                foundContactPage = true;
              }
            }
          } catch (e) {
            // Continue to next path
          }
        }
        
        if (!foundContactPage) {
          try {
            const mainResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${firecrawlApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                url: domain,
                formats: ['markdown'],
                onlyMainContent: true,
                timeout: 10000,
              }),
            });
            
            if (mainResponse.ok) {
              const mainData = await mainResponse.json();
              if (mainData.success && mainData.data?.markdown) {
                contactContent = mainData.data.markdown.substring(0, 2000);
              }
            }
          } catch (e) {
            // Use empty content
          }
        }
        
        return { brand, contactContent };
      } catch (e) {
        return { brand, contactContent: '' };
      }
    });
    
    const crawlResults = await Promise.all(crawlPromises);
    
    const contentForAI = crawlResults.map((r, idx) => 
      `--- Brand ${idx + 1}: ${r.brand.name} (${r.brand.website}) ---\n${r.contactContent || 'No additional content found'}`
    ).join('\n\n');
    
    const prompt = `Extract decision-maker contact information for these brands. Focus on finding real people in marketing, partnerships, or brand management roles.

${contentForAI}

For each brand, find:
1. Decision maker name (look for: Head of Marketing, Marketing Director, Brand Manager, Partnerships Manager, CMO, VP Marketing, Influencer Marketing Manager, etc.)
2. Decision maker title (their actual job title)
3. Decision maker email (look for actual emails in content, or construct using common patterns: firstname@domain.com, first.last@domain.com, firstinitiallast@domain.com)
4. Region (determine from content, phone numbers, addresses: North America, Europe, Asia, South America, Australia & Oceania, Middle East, Africa, or Global)

If you find a general contact email like hello@, info@, contact@ - that's better than nothing but prefer personal emails.

Return ONLY valid JSON:
{
  "brands": [
    {
      "name": "Brand Name",
      "website": "https://domain.com",
      "decision_maker_name": "Sarah Johnson",
      "decision_maker_title": "Head of Influencer Marketing",
      "decision_maker_email": "sarah.johnson@domain.com",
      "region": "North America"
    }
  ]
}`;

    try {
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'system', content: 'You are a data extraction assistant specializing in finding marketing decision-makers at brands. Extract real contact information from web content. Use realistic name formats and email patterns. Always return valid JSON only.' },
            { role: 'user', content: prompt }
          ],
        }),
      });

      if (!aiResponse.ok) {
        console.error('AI extraction failed for batch', i);
        enhancedLeads.push(...batch);
        continue;
      }

      const aiData = await aiResponse.json();
      const content = aiData.choices?.[0]?.message?.content || '';

      let cleanContent = content;
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        cleanContent = jsonMatch[1].trim();
      } else {
        const jsonObjectMatch = content.match(/\{[\s\S]*\}/);
        if (jsonObjectMatch) {
          cleanContent = jsonObjectMatch[0];
        }
      }

      const parsed = JSON.parse(cleanContent);
      if (parsed.brands && Array.isArray(parsed.brands)) {
        for (const aiResult of parsed.brands) {
          const originalBrand = batch.find(b => 
            b.website.includes(aiResult.website?.replace(/https?:\/\//, '').replace(/\/$/, ''))
          ) || batch.find(b => b.name.toLowerCase() === aiResult.name?.toLowerCase());
          
          if (originalBrand) {
            enhancedLeads.push({
              name: aiResult.name || originalBrand.name,
              website: originalBrand.website,
              decision_maker_name: aiResult.decision_maker_name || null,
              decision_maker_title: aiResult.decision_maker_title || null,
              decision_maker_email: aiResult.decision_maker_email || null,
              region: aiResult.region || region,
              logo_url: originalBrand.logo_url,
            });
          }
        }
      }
      
      for (const brand of batch) {
        if (!enhancedLeads.some(e => e.website === brand.website)) {
          enhancedLeads.push(brand);
        }
      }
    } catch (e) {
      console.error('Failed to parse AI response for batch', i, e);
      enhancedLeads.push(...batch);
    }
  }

  console.log(`Extracted ${enhancedLeads.length} leads via Firecrawl`);
  return enhancedLeads.slice(0, count);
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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !userData.user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authenticatedUserId = userData.user.id;

    const { campaignId, categories, category, region = 'Global' } = await req.json();
    
    // Support both new 'categories' array and legacy 'category' string
    const categoryList: string[] = categories || (category ? [category] : []);
    
    if (categoryList.length === 0) {
      throw new Error('No categories provided');
    }
    
    const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    // Get campaign to find user_id
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('user_id')
      .eq('id', campaignId)
      .single();

    if (campaignError || !campaign) {
      throw new Error('Campaign not found');
    }

    // Verify user owns this campaign
    if (campaign.user_id !== authenticatedUserId) {
      console.error('Access denied: user does not own campaign');
      return new Response(
        JSON.stringify({ error: 'Access denied' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check subscription exists
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', campaign.user_id)
      .single();

    if (subError || !subscription) {
      console.error('Subscription fetch error:', subError);
      throw new Error('Could not verify subscription');
    }

    // SECURITY: Verify user has active subscription
    if (subscription.access_status !== 'active') {
      console.log(`Access denied for user ${authenticatedUserId}: access_status=${subscription.access_status}`);
      return new Response(
        JSON.stringify({ 
          error: 'Active subscription required', 
          code: 'NO_ACTIVE_SUBSCRIPTION',
          message: 'You need an active subscription to find leads. Please subscribe to continue.'
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Finding ALL leads for categories: ${categoryList.join(', ')}`);

    // Import AI credits helper for when AI is used in lead discovery
    const { checkAICredits, incrementAICredits } = await import('../_shared/ai-credits.ts');

    // Step 1: Get ALL leads from pre-loaded database
    const { leads: poolLeads, source: poolSource, totalAvailable, hasMore } = await getLeadsFromPool(
      supabase, categoryList, region, campaignId
    );

    console.log(`Pool returned ${poolLeads.length} fresh leads`);

    let allLeads: any[] = [...poolLeads];
    let finalSource = poolSource;

    // Step 2: If pool is empty and Firecrawl is configured, try AI discovery for each category
    if (allLeads.length === 0 && FIRECRAWL_API_KEY && LOVABLE_API_KEY) {
      console.log('No leads in pool, attempting Firecrawl discovery for all categories');
      
      // Check AI credits before using AI for lead discovery
      const creditCheck = await checkAICredits(authenticatedUserId);
      if (!creditCheck.allowed) {
        return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
          status: creditCheck.statusCode || 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      try {
        // Distribute search across all categories
        const leadsPerCategory = Math.ceil(50 / categoryList.length);
        
        for (const cat of categoryList) {
          const firecrawlLeads = await discoverLeadsViaFirecrawl(
            FIRECRAWL_API_KEY,
            LOVABLE_API_KEY,
            cat,
            region,
            leadsPerCategory
          );
          allLeads.push(...firecrawlLeads);
        }
        
        // Increment AI credits after successful AI usage
        await incrementAICredits(authenticatedUserId);
        
        finalSource = 'firecrawl';
      } catch (firecrawlError) {
        console.error('Firecrawl discovery failed:', firecrawlError);
      }
    }

    if (allLeads.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'All available leads for these categories have already been added to your campaign.',
          brands: [],
          plan: subscription?.plan || 'free',
          source: 'none',
          totalAvailable: 0,
          hasMore: false
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Insert leads into brands table in batches to avoid statement timeout
    // Cap at 500 brands per call to prevent timeout issues
    const INSERT_BATCH_SIZE = 100;
    const MAX_BRANDS_PER_CALL = 500;
    
    const brandsToInsert = allLeads.slice(0, MAX_BRANDS_PER_CALL).map((lead) => ({
      campaign_id: campaignId,
      name: lead.name,
      website: lead.website,
      category: lead.category || categoryList[0],
      decision_maker_name: lead.decision_maker_name,
      decision_maker_title: lead.decision_maker_title,
      decision_maker_email: lead.decision_maker_email,
      region: lead.region || region,
      logo_url: lead.logo_url || getLogoUrl(lead.website),
    }));

    let insertedCount = 0;
    let hasPartialFailure = false;

    // Insert in smaller batches (100) without .select() for faster execution
    for (let i = 0; i < brandsToInsert.length; i += INSERT_BATCH_SIZE) {
      const batch = brandsToInsert.slice(i, i + INSERT_BATCH_SIZE);
      
      try {
        const { error: insertError } = await supabase
          .from('brands')
          .insert(batch);

        if (insertError) {
          console.error(`Insert error at batch ${Math.floor(i / INSERT_BATCH_SIZE)}:`, insertError);
          hasPartialFailure = true;
          continue; // Continue with next batch instead of throwing
        }

        insertedCount += batch.length;
        console.log(`Inserted batch ${Math.floor(i / INSERT_BATCH_SIZE) + 1}: ${batch.length} brands, total so far: ${insertedCount}`);
      } catch (batchError) {
        console.error(`Batch ${Math.floor(i / INSERT_BATCH_SIZE)} failed:`, batchError);
        hasPartialFailure = true;
        continue;
      }
    }

    // Return success if any brands were inserted
    if (insertedCount > 0) {
      console.log(`Successfully inserted ${insertedCount} leads (source: ${finalSource})`);
      
      return new Response(
        JSON.stringify({ 
          success: true,
          insertedCount,
          hasPartialFailure,
          plan: subscription?.plan || 'free',
          source: finalSource,
          fromDatabase: poolLeads.length,
          totalAvailable: brandsToInsert.length,
          hasMore: allLeads.length > MAX_BRANDS_PER_CALL
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // No brands inserted at all
    return new Response(
      JSON.stringify({ 
        error: 'Failed to insert leads',
        insertedCount: 0,
        plan: subscription?.plan || 'free',
        source: finalSource
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in find-leads:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
