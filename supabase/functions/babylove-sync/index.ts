import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BabyLoveArticle {
  id: number;
  title: string;
  slug?: string;
  // API returns field names with spaces
  "content html"?: string;
  "content markdown"?: string;
  "meta description"?: string;
  "hero image url"?: string;
  "created at"?: string;
  // Standard fields
  seedKeyword?: string;
  keywords?: string[];
  languageCode?: string;
  excerpt?: string;
  orgWebsite?: string;
  publicUrl?: string;
  // Fallback snake_case versions
  content_html?: string;
  content?: string;
  meta_description?: string;
  hero_image_url?: string;
  created_at?: string;
  // Index signature for flexible field access
  [key: string]: unknown;
}

// Flexible field getter - handles space-separated, snake_case, and camelCase
function getField(article: BabyLoveArticle, ...keys: string[]): unknown {
  for (const key of keys) {
    if (article[key] !== undefined && article[key] !== null) {
      return article[key];
    }
  }
  return undefined;
}

interface SyncRequest {
  mode: 'sync_all' | 'sync_one';
  article_id?: number;
  limit?: number;
  page?: number;
}

function generateSlug(title: string): string {
  const baseSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
  
  const suffix = Math.random().toString(36).substring(2, 8);
  return `${baseSlug}-${suffix}`;
}

// Helper to fetch full article content by ID
async function fetchFullArticle(articleId: number, apiKey: string): Promise<BabyLoveArticle | null> {
  try {
    const response = await fetch(
      `https://api.babylovegrowth.ai/api/integrations/v1/articles/${articleId}`,
      {
        headers: {
          'X-API-Key': apiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error(`Failed to fetch article ${articleId}: ${response.status}`);
      return null;
    }

    return await response.json();
  } catch (err) {
    console.error(`Error fetching article ${articleId}:`, err);
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const BABYLOVE_API_KEY = Deno.env.get('BABYLOVE_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    if (!BABYLOVE_API_KEY) {
      console.error('BABYLOVE_API_KEY is not configured');
      return new Response(
        JSON.stringify({ success: false, error: 'API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the request is from an admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Verify user has admin role
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getUser(token);
    
    if (claimsError || !claimsData.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: hasAdminRole } = await supabase.rpc('has_any_admin_role', { 
      _user_id: claimsData.user.id 
    });

    if (!hasAdminRole) {
      return new Response(
        JSON.stringify({ success: false, error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body: SyncRequest = await req.json();
    const { mode, article_id, limit = 50, page = 1 } = body;

    console.log('Sync request:', { mode, article_id, limit, page });

    const results = {
      imported: 0,
      skipped: 0,
      errors: 0,
      articles: [] as { id: string; title: string; slug: string; status: string }[],
    };

    if (mode === 'sync_one' && article_id) {
      // Fetch single article directly - this endpoint returns full content
      const article = await fetchFullArticle(article_id, BABYLOVE_API_KEY);
      
      if (!article) {
        return new Response(
          JSON.stringify({ success: false, error: 'Failed to fetch article' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Log the response keys for debugging
      console.log('Single article response keys:', Object.keys(article));
      
      await processArticle(article, supabase, results);
    } else {
      // Step 1: Fetch article list (metadata only)
      console.log('Step 1: Fetching article list...');
      const listResponse = await fetch(
        `https://api.babylovegrowth.ai/api/integrations/v1/articles?limit=${limit}&page=${page}`,
        {
          headers: {
            'X-API-Key': BABYLOVE_API_KEY,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!listResponse.ok) {
        const errorText = await listResponse.text();
        console.error('BabyLove API error:', listResponse.status, errorText);
        return new Response(
          JSON.stringify({ success: false, error: `API error: ${listResponse.status}` }),
          { status: listResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await listResponse.json();
      const articleSummaries: BabyLoveArticle[] = data.articles || data.data || data || [];
      
      console.log(`Step 1 complete: Found ${articleSummaries.length} articles in list`);

      // Step 2: Fetch full content for each article
      console.log('Step 2: Fetching full content for each article...');
      
      for (let i = 0; i < articleSummaries.length; i++) {
        const summary = articleSummaries[i];
        console.log(`Processing article ${i + 1}/${articleSummaries.length}: "${summary.title}" (ID: ${summary.id})`);

        // Fetch full article with content
        const fullArticle = await fetchFullArticle(summary.id, BABYLOVE_API_KEY);
        
        if (!fullArticle) {
          console.error(`Failed to fetch full content for article ${summary.id}`);
          results.errors++;
          continue;
        }

        // Log raw response keys for the first article to debug field names
        if (i === 0) {
          console.log('Sample full article response keys:', Object.keys(fullArticle));
          console.log('Sample article data preview:', {
            id: fullArticle.id,
            title: fullArticle.title,
            hasContentHtml: !!(fullArticle['content html'] || fullArticle.content_html || fullArticle.content),
            hasMetaDescription: !!(fullArticle['meta description'] || fullArticle.meta_description),
            hasHeroImageUrl: !!(fullArticle['hero image url'] || fullArticle.hero_image_url),
          });
        }

        await processArticle(fullArticle, supabase, results);

        // Rate limiting: wait 200ms between requests
        if (i < articleSummaries.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }
    }

    console.log('Sync complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Synced ${results.imported} articles`,
        ...results,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in babylove-sync:', error);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// Process a single article and insert into blog_posts
// deno-lint-ignore no-explicit-any
async function processArticle(
  article: BabyLoveArticle,
  supabase: any,
  results: { imported: number; skipped: number; errors: number; articles: { id: string; title: string; slug: string; status: string }[] }
) {
  try {
    // Generate unique slug
    let slug = article.slug || generateSlug(article.title);
    
    // Check if slug already exists
    const { data: existing } = await supabase
      .from('blog_posts')
      .select('id, slug')
      .eq('slug', slug)
      .maybeSingle();

    if (existing) {
      console.log(`Skipping article "${article.title}" - slug already exists`);
      results.skipped++;
      return;
    }

    // If original slug was taken, generate new one with suffix
    if (article.slug) {
      const { data: slugCheck } = await supabase
        .from('blog_posts')
        .select('id')
        .eq('slug', article.slug)
        .maybeSingle();
      
      if (slugCheck) {
        slug = generateSlug(article.title);
      }
    }

    // Extract fields using normalizer (handles space-separated, snake_case, and plain 'content')
    const contentHtml = getField(article, 'content html', 'content_html', 'contentHtml', 'content') as string | undefined;
    const metaDescription = getField(article, 'meta description', 'meta_description', 'metaDescription') as string | undefined;
    const heroImageUrl = getField(article, 'hero image url', 'hero_image_url', 'heroImageUrl') as string | undefined;
    
    console.log(`Article "${article.title}" field extraction:`, {
      hasContentHtml: !!contentHtml,
      contentLength: contentHtml?.length || 0,
      hasMetaDescription: !!metaDescription,
      hasHeroImageUrl: !!heroImageUrl,
      hasExcerpt: !!article.excerpt,
      hasSeedKeyword: !!article.seedKeyword,
      hasKeywords: !!(article.keywords?.length),
    });

    if (!contentHtml) {
      console.error(`Article "${article.title}" has no content - skipping`);
      results.errors++;
      return;
    }

    // Create blog post with normalized fields
    const postData = {
      title: article.title,
      slug,
      content: contentHtml,
      excerpt: article.excerpt || metaDescription?.substring(0, 300),
      meta_description: metaDescription,
      featured_image_url: heroImageUrl,
      og_image_url: heroImageUrl,
      target_keyword: article.seedKeyword,
      secondary_keywords: article.keywords || [],
      status: 'draft' as const,
    };

    const { data: newPost, error: insertError } = await supabase
      .from('blog_posts')
      .insert(postData)
      .select('id, title, slug, status')
      .single();

    if (insertError) {
      console.error(`Error inserting article "${article.title}":`, insertError);
      results.errors++;
      return;
    }

    console.log(`Imported article: ${newPost.title} (${newPost.slug})`);
    results.imported++;
    results.articles.push({
      id: newPost.id,
      title: newPost.title,
      slug: newPost.slug,
      status: newPost.status,
    });
  } catch (err) {
    console.error(`Error processing article "${article.title}":`, err);
    results.errors++;
  }
}
