import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/xml',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the base URL from request or use default
    const url = new URL(req.url);
    const baseUrl = url.searchParams.get('baseUrl') || 'https://pittch.app';

    // Fetch all published blog posts with indexability check
    const { data: posts, error: postsError } = await supabase
      .from('blog_posts')
      .select('slug, updated_at, published_at, robots_index, meta_robots')
      .eq('status', 'published')
      .order('published_at', { ascending: false });

    if (postsError) {
      console.error('Error fetching posts:', postsError);
      throw postsError;
    }

    // Fetch site settings for default robots behavior
    const { data: siteSettings } = await supabase
      .from('site_settings')
      .select('default_robots_index')
      .single();

    const defaultIndex = siteSettings?.default_robots_index ?? true;

    // Fetch all blog categories with is_indexable check
    const { data: categories, error: categoriesError } = await supabase
      .from('blog_categories')
      .select('slug, updated_at, is_indexable');

    if (categoriesError) {
      console.error('Error fetching categories:', categoriesError);
      throw categoriesError;
    }

    // Fetch tags that are indexable
    const { data: tags, error: tagsError } = await supabase
      .from('blog_tags')
      .select('slug, updated_at, is_indexable')
      .eq('is_indexable', true);

    // Build sitemap XML
    const today = new Date().toISOString().split('T')[0];
    
    let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- Static pages -->
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/blog</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/contact</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${baseUrl}/privacy-policy</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>${baseUrl}/terms-of-service</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>`;

    // Add blog posts (only indexable ones)
    for (const post of posts || []) {
      // Check if post should be indexed
      const isIndexable = post.robots_index !== null 
        ? post.robots_index 
        : (post.meta_robots?.includes('noindex') ? false : defaultIndex);
      
      if (!isIndexable) continue;

      const lastmod = post.updated_at || post.published_at || today;
      const formattedDate = new Date(lastmod).toISOString().split('T')[0];
      sitemap += `
  <url>
    <loc>${baseUrl}/blog/${post.slug}</loc>
    <lastmod>${formattedDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    }

    // Add blog categories (only indexable ones)
    for (const category of categories || []) {
      if (category.is_indexable === false) continue;
      
      const lastmod = category.updated_at || today;
      const formattedDate = new Date(lastmod).toISOString().split('T')[0];
      sitemap += `
  <url>
    <loc>${baseUrl}/blog/category/${category.slug}</loc>
    <lastmod>${formattedDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`;
    }

    // Add indexable tags
    for (const tag of tags || []) {
      const lastmod = tag.updated_at || today;
      const formattedDate = new Date(lastmod).toISOString().split('T')[0];
      sitemap += `
  <url>
    <loc>${baseUrl}/blog/tag/${tag.slug}</loc>
    <lastmod>${formattedDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.5</priority>
  </url>`;
    }

    // Add blog categories
    for (const category of categories || []) {
      const lastmod = category.updated_at || today;
      const formattedDate = new Date(lastmod).toISOString().split('T')[0];
      sitemap += `
  <url>
    <loc>${baseUrl}/blog/category/${category.slug}</loc>
    <lastmod>${formattedDate}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`;
    }

    sitemap += `
</urlset>`;

    console.log(`Generated sitemap with ${(posts?.length || 0) + (categories?.length || 0)} dynamic URLs`);

    return new Response(sitemap, {
      headers: corsHeaders,
      status: 200,
    });
  } catch (error) {
    console.error('Error generating sitemap:', error);
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://pittch.app/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`,
      { headers: corsHeaders, status: 200 }
    );
  }
});
