import "https://deno.land/x/xhr@0.1.0/mod.ts";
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
    // Verify JWT authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing authorization header');
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('Auth error:', authError?.message);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    console.log('Authenticated user:', user.id);

    // Check AI credits (credits are reserved atomically in this call)
    const { checkAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { type, profile, category, content, name, categories } = body;
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Handle bio generation
    if (type === 'bio') {
      const bioPrompt = `Write a compelling, professional bio for a UGC content creator named "${name || 'Creator'}". 
Their content categories include: ${categories || 'various niches'}.

The bio should be:
- 2-3 sentences
- Professional but personable
- Highlight their expertise in creating engaging content
- Mention their collaborative approach with brands
- Be suitable for a pitch document to brands

Write only the bio text, no quotes or extra formatting.`;

      const bioResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'system', content: 'You are an expert at writing professional bios for UGC content creators.' },
            { role: 'user', content: bioPrompt }
          ],
        }),
      });

      if (!bioResponse.ok) {
        if (bioResponse.status === 429) {
          return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (bioResponse.status === 402) {
          return new Response(JSON.stringify({ error: "AI credits depleted. Please add credits in workspace settings." }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        throw new Error('AI generation failed');
      }

      const bioData = await bioResponse.json();
      const bio = bioData.choices[0].message.content;

      // Credits already reserved atomically in checkAICredits

      return new Response(
        JSON.stringify({ bio }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle full pitch generation
    const systemPrompt = `You are an expert UGC creator pitch writer. Create compelling, professional pitch documents that help creators land brand deals. Focus on the creator's unique value proposition, content quality, and audience engagement.`;

    const userPrompt = `Create a professional pitch document for a UGC creator with the following details:

Creator Profile:
- Name: ${profile.full_name || 'UGC Creator'}
- Bio: ${profile.bio || 'Experienced UGC creator'}
- Categories: ${profile.categories?.join(', ') || category}
- Instagram: ${profile.social_instagram || 'N/A'}
- TikTok: ${profile.social_tiktok || 'N/A'}
- YouTube: ${profile.social_youtube || 'N/A'}
- Hourly Rate: $${profile.hourly_rate || 'Negotiable'}
- Project Rate: $${profile.project_rate || 'Negotiable'}

Target Category: ${category}

Content Portfolio (${content?.length || 0} pieces):
${content?.map((c: any) => `- ${c.title} (${c.content_type}): ${c.views?.toLocaleString() || 0} views, ${c.engagement_rate || 0}% engagement`).join('\n') || 'No content provided'}

Create a pitch document that:
1. Opens with a compelling hook about their expertise in ${category}
2. Highlights their content performance and engagement metrics
3. Explains their unique value proposition
4. Outlines collaboration opportunities and pricing
5. Includes a clear call-to-action

Format the pitch as a professional document with clear sections. Keep it concise (300-400 words) but impactful.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits depleted. Please add credits in workspace settings." }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error('AI generation failed');
    }

    const data = await response.json();
    const pitchContent = data.choices[0].message.content;

    // Credits already reserved atomically in checkAICredits

    return new Response(
      JSON.stringify({ pitch: pitchContent }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in generate-pitch:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
