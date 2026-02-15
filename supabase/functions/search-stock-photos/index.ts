import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface StockPhoto {
  id: string;
  url: string;
  thumbnailUrl: string;
  photographer: string;
  photographerUrl: string;
  source: 'unsplash' | 'pexels';
}

interface SearchResponse {
  photos: StockPhoto[];
  totalPages: number;
  totalResults: number;
}

async function searchUnsplash(query: string, page: number, perPage: number): Promise<SearchResponse> {
  const accessKey = Deno.env.get('UNSPLASH_ACCESS_KEY');
  if (!accessKey) {
    throw new Error('UNSPLASH_ACCESS_KEY not configured');
  }

  const url = new URL('https://api.unsplash.com/search/photos');
  url.searchParams.set('query', query);
  url.searchParams.set('page', page.toString());
  url.searchParams.set('per_page', perPage.toString());

  const response = await fetch(url.toString(), {
    headers: {
      'Authorization': `Client-ID ${accessKey}`,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('Unsplash API error:', error);
    throw new Error(`Unsplash API error: ${response.status}`);
  }

  const data = await response.json();
  
  const photos: StockPhoto[] = data.results.map((photo: any) => ({
    id: photo.id,
    url: photo.urls.regular,
    thumbnailUrl: photo.urls.small,
    photographer: photo.user.name,
    photographerUrl: photo.user.links.html,
    source: 'unsplash' as const,
  }));

  return {
    photos,
    totalPages: data.total_pages,
    totalResults: data.total,
  };
}

async function searchPexels(query: string, page: number, perPage: number): Promise<SearchResponse> {
  const apiKey = Deno.env.get('PEXELS_API_KEY');
  if (!apiKey) {
    throw new Error('PEXELS_API_KEY not configured');
  }

  const url = new URL('https://api.pexels.com/v1/search');
  url.searchParams.set('query', query);
  url.searchParams.set('page', page.toString());
  url.searchParams.set('per_page', perPage.toString());

  const response = await fetch(url.toString(), {
    headers: {
      'Authorization': apiKey,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('Pexels API error:', error);
    throw new Error(`Pexels API error: ${response.status}`);
  }

  const data = await response.json();
  
  const photos: StockPhoto[] = data.photos.map((photo: any) => ({
    id: photo.id.toString(),
    url: photo.src.large,
    thumbnailUrl: photo.src.medium,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    source: 'pexels' as const,
  }));

  const totalPages = Math.ceil(data.total_results / perPage);

  return {
    photos,
    totalPages,
    totalResults: data.total_results,
  };
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { query, provider = 'unsplash', page = 1, per_page = 15 } = await req.json();

    if (!query || typeof query !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Query parameter is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Searching ${provider} for: "${query}" (page ${page})`);

    let result: SearchResponse;

    if (provider === 'pexels') {
      result = await searchPexels(query, page, per_page);
    } else {
      result = await searchUnsplash(query, page, per_page);
    }

    console.log(`Found ${result.photos.length} photos (${result.totalResults} total)`);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Search error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to search photos';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
