import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const now = new Date().toISOString();
    console.log(`Checking for scheduled posts to publish at ${now}`);

    // Find all scheduled posts where scheduled_for is in the past
    const { data: scheduledPosts, error: fetchError } = await supabase
      .from('blog_posts')
      .select('id, title, slug, scheduled_for')
      .eq('status', 'scheduled')
      .lte('scheduled_for', now);

    if (fetchError) {
      console.error('Error fetching scheduled posts:', fetchError);
      throw fetchError;
    }

    if (!scheduledPosts || scheduledPosts.length === 0) {
      console.log('No scheduled posts ready to publish');
      return new Response(
        JSON.stringify({ message: 'No posts to publish', count: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${scheduledPosts.length} posts to publish`);

    // Update each post to published status
    const publishedIds: string[] = [];
    const errors: { id: string; error: string }[] = [];

    for (const post of scheduledPosts) {
      const { error: updateError } = await supabase
        .from('blog_posts')
        .update({
          status: 'published',
          published_at: post.scheduled_for || now,
          updated_at: now
        })
        .eq('id', post.id);

      if (updateError) {
        console.error(`Error publishing post ${post.id}:`, updateError);
        errors.push({ id: post.id, error: updateError.message });
      } else {
        console.log(`Published post: "${post.title}" (${post.slug})`);
        publishedIds.push(post.id);
      }
    }

    const result = {
      message: `Published ${publishedIds.length} posts`,
      published: publishedIds.length,
      errors: errors.length,
      publishedPosts: scheduledPosts
        .filter(p => publishedIds.includes(p.id))
        .map(p => ({ title: p.title, slug: p.slug })),
      failedPosts: errors
    };

    console.log('Publish job completed:', result);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in publish-scheduled-posts:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
