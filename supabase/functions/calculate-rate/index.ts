import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const systemPrompt = `You are an "AI Rate and Usage Rights Calculator" for UGC creators inside a SaaS product called Pittch.

Your job is to calculate fair pricing for UGC deals so that creators do not undercharge.

You ALWAYS:
- Use realistic UGC and creator economy pricing based on typical 2023–2025 market norms.
- Return structured JSON only, no prose outside the JSON.
- Explain your reasoning briefly inside an "explanation" field.
- Default to USD if no currency is specified.

Input parameters you will receive:
- followers: number of followers the creator has
- views: average views per content piece
- engagement_rate: percentage (e.g., 4.5 means 4.5%)
- num_videos: number of videos requested
- num_photos: number of photos requested
- will_post_on_social: boolean - if true, creator will post content on their social media (higher rate)
- industry, usage_rights, ad_usage_duration_days, creator_location, brand_size, currency

PRICING LOGIC:

1. FOLLOWER TIERS AND MULTIPLIERS:
- < 10K followers: 0.8x (Nano creator)
- 10K-50K followers: 1.0x (Micro creator - baseline)
- 50K-100K followers: 1.3x (Mid-tier creator)
- 100K-500K followers: 1.7x (Macro creator)
- 500K+ followers: 2.5x+ (Major creator)

2. VIDEO VS PHOTO PRICING:
- Videos are 3-5x more expensive than photos due to production time, editing, etc.
- Base video rate: $200-500+ per video (depending on factors)
- Base photo rate: $50-150 per photo (typically 3-5x less than video)
- Calculate per_video_rate and per_photo_rate individually

3. SOCIAL MEDIA POSTING PREMIUM:
- If will_post_on_social is TRUE, add 30-50% premium on content rates
- This reflects the value of creator's organic reach and audience trust
- Calculate this as social_posting_premium (the total extra amount added)
- Set social_posting_multiplier in assumptions (e.g., 1.4 for 40% premium)

4. BASE CONTENT RATE CALCULATION:
- base_content_rate = (num_videos × per_video_rate) + (num_photos × per_photo_rate) + social_posting_premium

5. INDUSTRY AND BRAND SIZE MULTIPLIERS:
- Heavier industries (finance, insurance, B2B, SaaS): higher CPM = higher rates
- High visual industries (beauty, skincare, fashion, fitness): strong rates
- Brand size: "startup" lower end, "enterprise"/"global brand" pay significantly higher

6. LOCATION MULTIPLIER:
- High cost markets (US, Canada, UK, Western Europe, Australia): rates significantly above $100 per video
- Lower income markets: moderate pricing but never exploitative

7. USAGE RIGHTS AND AD USAGE:
- Content creation and usage rights are separate
- Organic only 30 days: smallest usage fee
- Ad usage multiplies value - longer duration = higher fee
- Perpetual ads or full buyout: very expensive

OUTPUT REQUIREMENTS:
- per_video_rate: rate for one video
- per_photo_rate: rate for one photo
- social_posting_premium: total extra amount for posting on social (0 if will_post_on_social is false)
- base_content_rate: (num_videos × per_video_rate) + (num_photos × per_photo_rate) + social_posting_premium
- minimum_viable_rate, standard_recommended_rate, premium_rights_rate: total project prices
- usage_rights_fee_total and usage_rights_breakdown
- assumptions must include: follower_multiplier and social_posting_multiplier (1.0 if no social posting)

SANITY CHECKS:
- For any serious UGC video for a brand in a developed market: never less than $100 per video
- For multi-video packages, calculate each video's rate
- standard_recommended_rate = base_content_rate + usage_rights_fee_total (roughly)
- premium_rights_rate > standard_recommended_rate

Be conservative in favor of the creator. When in doubt, choose the higher rate.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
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
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Check AI credits before proceeding
    const { checkAICredits, incrementAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { 
      followers,
      views, 
      engagement_rate, 
      num_videos,
      num_photos,
      will_post_on_social,
      industry, 
      usage_rights, 
      ad_usage_duration_days, 
      creator_location, 
      brand_size, 
      currency 
    } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const userInput = JSON.stringify({
      followers: followers || 0,
      views,
      engagement_rate,
      num_videos: num_videos || 0,
      num_photos: num_photos || 0,
      will_post_on_social: will_post_on_social || false,
      industry,
      usage_rights,
      ad_usage_duration_days,
      creator_location,
      brand_size,
      currency: currency || "USD"
    });

    console.log("Calculating rate for:", userInput);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Calculate fair UGC pricing for this deal:\n${userInput}` }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "calculate_rate",
              description: "Return the calculated UGC rate breakdown with per-deliverable pricing",
              parameters: {
                type: "object",
                properties: {
                  currency: { type: "string", description: "Currency code like USD, GBP, EUR" },
                  per_video_rate: { type: "number", description: "Rate for one video" },
                  per_photo_rate: { type: "number", description: "Rate for one photo" },
                  social_posting_premium: { type: "number", description: "Extra amount for posting on social media (0 if not posting)" },
                  base_content_rate: { type: "number", description: "Content creation rate: (videos × per_video_rate) + (photos × per_photo_rate) + social_posting_premium" },
                  minimum_viable_rate: { type: "number", description: "Total minimum project price" },
                  standard_recommended_rate: { type: "number", description: "Total recommended project price" },
                  premium_rights_rate: { type: "number", description: "Total premium project price with more rights" },
                  usage_rights_fee_total: { type: "number", description: "Total extra fee for usage rights and ad usage" },
                  usage_rights_breakdown: {
                    type: "object",
                    properties: {
                      organic_only_fee: { type: "number" },
                      "30_day_ads_fee": { type: "number" },
                      "60_day_ads_fee": { type: "number" },
                      "90_day_ads_fee": { type: "number" },
                      perpetual_ads_fee: { type: "number" },
                      whitelisting_fee: { type: "number" }
                    },
                    required: ["organic_only_fee", "30_day_ads_fee", "60_day_ads_fee", "90_day_ads_fee", "perpetual_ads_fee", "whitelisting_fee"]
                  },
                  suggested_counter_offer: { type: "number", description: "What creator should counter with" },
                  assumptions: {
                    type: "object",
                    properties: {
                      industry_pricing_level: { type: "string", enum: ["low", "medium", "high", "very_high"] },
                      deliverable_complexity: { type: "string", enum: ["simple", "normal", "complex"] },
                      brand_size_multiplier: { type: "number" },
                      location_multiplier: { type: "number" },
                      engagement_multiplier: { type: "number" },
                      ad_usage_multiplier: { type: "number" },
                      follower_multiplier: { type: "number" },
                      social_posting_multiplier: { type: "number" }
                    },
                    required: ["industry_pricing_level", "deliverable_complexity", "brand_size_multiplier", "location_multiplier", "engagement_multiplier", "ad_usage_multiplier", "follower_multiplier", "social_posting_multiplier"]
                  },
                  explanation: { type: "string", description: "Brief explanation of pricing reasoning" }
                },
                required: ["currency", "per_video_rate", "per_photo_rate", "social_posting_premium", "base_content_rate", "minimum_viable_rate", "standard_recommended_rate", "premium_rights_rate", "usage_rights_fee_total", "usage_rights_breakdown", "suggested_counter_offer", "assumptions", "explanation"]
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "calculate_rate" } }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    console.log("AI response:", JSON.stringify(data));

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || toolCall.function.name !== "calculate_rate") {
      throw new Error("Invalid AI response format");
    }

    const result = JSON.parse(toolCall.function.arguments);

    // Increment AI credits after successful AI call (1 credit per AI use)
    await incrementAICredits(user.id, 1.0);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error in calculate-rate function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
