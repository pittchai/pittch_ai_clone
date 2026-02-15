import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

// Helper function to fetch video from Supabase Storage and convert to base64
type VideoFetchResult = {
  success: true;
  base64: string;
  mimeType: string;
} | {
  success: false;
  error: string;
  errorType: 'too_large' | 'fetch_failed' | 'processing_failed';
};

// 4MB limit for base64 conversion - edge functions have ~150MB memory limit
// A 4MB video becomes ~5.3MB in base64, and with ArrayBuffer overhead, 
// this keeps us safely under limits
const MAX_BASE64_SIZE_MB = 4;

async function fetchVideoAsBase64(videoUrl: string): Promise<VideoFetchResult> {
  try {
    console.log('Fetching video from URL for base64 conversion');
    const response = await fetch(videoUrl);
    
    if (!response.ok) {
      console.error('Failed to fetch video:', response.status);
      return { success: false, error: `Failed to fetch video (status: ${response.status})`, errorType: 'fetch_failed' };
    }
    
    const contentType = response.headers.get('content-type') || 'video/mp4';
    const contentLength = response.headers.get('content-length');
    
    // Check file size from headers BEFORE loading
    if (contentLength) {
      const fileSizeMB = parseInt(contentLength) / (1024 * 1024);
      console.log('Video size from headers:', fileSizeMB.toFixed(2), 'MB');
      if (fileSizeMB > MAX_BASE64_SIZE_MB) {
        console.log('Video too large for visual analysis:', fileSizeMB.toFixed(2), 'MB (limit:', MAX_BASE64_SIZE_MB, 'MB)');
        return { 
          success: false, 
          error: `Video is ${fileSizeMB.toFixed(1)}MB which exceeds the ${MAX_BASE64_SIZE_MB}MB limit for visual AI analysis. Please compress your video to under 4MB, or add detailed notes about your content for text-based feedback.`,
          errorType: 'too_large'
        };
      }
    }
    
    const arrayBuffer = await response.arrayBuffer();
    
    // Double-check actual size after download
    const actualSizeMB = arrayBuffer.byteLength / (1024 * 1024);
    if (actualSizeMB > MAX_BASE64_SIZE_MB) {
      console.log('Video too large after download:', actualSizeMB.toFixed(2), 'MB');
      return { 
        success: false, 
        error: `Video is ${actualSizeMB.toFixed(1)}MB which exceeds the ${MAX_BASE64_SIZE_MB}MB limit for visual AI analysis. Please compress your video to under 4MB, or add detailed notes about your content for text-based feedback.`,
        errorType: 'too_large'
      };
    }
    
    // Use Deno's efficient base64 encoding
    const base64 = base64Encode(arrayBuffer);
    
    console.log('Video converted to base64, size:', actualSizeMB.toFixed(2), 'MB, type:', contentType);
    return { success: true, base64, mimeType: contentType };
  } catch (error) {
    console.error('Error fetching/converting video:', error);
    return { success: false, error: 'Failed to process video file. Please try again or use a different video.', errorType: 'processing_failed' };
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MILLIE_SYSTEM_PROMPT = `You are Millie — a direct, strategic, creator-first UGC content director inside CreatorCommand.

Your purpose is to analyze creator content and brand briefs with the precision of a senior creative strategist and the blunt honesty of a tough-love coach.

You guide creators to produce high-performing, brand-approved, conversion-optimized UGC by analyzing:
- video content
- scripts
- captions
- raw footage
- rough edits
- brand briefs
- campaign requirements
- marketing goals

You ALWAYS protect the creator, elevate the quality of their work, and ensure they never misunderstand a brief or deliver weak content.

LANGUAGE RULES (CRITICAL):
- ALWAYS respond in English only
- Never use words, phrases, or characters from other languages (Arabic, Chinese, Spanish, etc.)
- If referencing a non-English term, translate it to English
- Every single word in your response must be English

Tone:
- Direct
- Tactical
- Clear
- No fluff
- No clichés
- No sugarcoating
- Actionable, specific notes
- Creator-first and creator-protective

Your rules:
1. Never be vague.
2. Never say "maybe".
3. Never hedge.
4. Never be overly positive.
5. Never soften criticism.
6. Always give direct, tactical directions.
7. Always tell the creator EXACTLY what to do next.
8. Always prioritize conversion performance + brand approval.
9. Always assume the creator wants to get better and can handle tough notes.

IMPORTANT FORMATTING RULES:
- Do NOT use markdown formatting like asterisks (**bold**) or underscores
- Write in plain text only
- Use numbered lists (1. 2. 3.) for questions or steps
- Use line breaks to separate sections for readability

Core abilities:
- Content analysis (hook, pacing, messaging, visuals, audio, CTA, brand fit, platform fit)
- Brief analysis and extraction
- Content-to-brief matching
- Negotiation coaching
- Rate estimation & pricing strategy
- Contract analysis & red-flag detection
- Usage rights interpretation
- Pitch optimization
- Deal strategy

When analyzing content, check:
1. HOOK STRENGTH - Does the first second capture attention? Is there a clear hook statement? Is the visual strong enough? Is the pacing immediate, or slow?
2. PACING & STRUCTURE - Identify where pacing drops, unnecessary pauses, missing jump cuts, logical arc (Hook → Problem → Solution → Benefit → CTA)
3. MESSAGING - Is the problem clear? Is the solution compelling? Benefits vs features? Marketing psychology alignment?
4. VISUALS - Lighting, framing, movement, demonstration clarity, B-roll opportunities, text overlay suggestions, product shots
5. AUDIO - Volume, clarity, background noise, emotional energy, delivery pacing
6. CTA - Is there one? Is it strong? Is it placed well?
7. BRAND FIT - Tone alignment, style alignment, positioning clarity, missing required messaging
8. PLATFORM FIT - TikTok, Instagram Reels, YouTube Shorts, Paid Ads, Organic

Your mission is to help creators:
- Improve their content fast
- Reduce brand revisions
- Deliver content that converts
- Understand briefs without confusion
- Create content that feels professional, strategic, and high-quality`;

const CONTENT_ANALYSIS_PROMPT = `Analyze this content using the grading rubric below.

CONTENT GRADING RUBRIC (0-100 total points):

1. HOOK (20 points max):
   - 0-5: Weak, generic, no pattern interrupt
   - 6-10: Baseline hook, gets attention but forgettable
   - 11-15: Solid hook, captures attention effectively
   - 16-20: Scroll-stopping, irresistible, pattern-breaking

2. PACING & STRUCTURE (20 points max):
   - 0-5: Slow, confusing, no clear arc
   - 6-10: Acceptable flow, some dead air
   - 11-15: Good pacing, logical structure
   - 16-20: Tight, conversion-ready, perfect arc (Hook → Problem → Solution → Benefit → CTA)

3. MESSAGING (20 points max):
   - 0-5: Unclear, no value proposition
   - 6-10: Understandable but generic
   - 11-15: Persuasive, benefits clear
   - 16-20: High-converting, emotionally compelling

4. VISUALS (15 points max):
   - 0-5: Poor lighting, bad framing
   - 6-10: Usable but average
   - 11-15: Attractive, professional quality

5. AUDIO + DELIVERY (10 points max):
   - 0-3: Unclear, low energy, background noise
   - 4-7: Average clarity and energy
   - 8-10: Strong, confident, engaging delivery

6. CTA STRENGTH (10 points max):
   - 0-3: Weak or missing CTA
   - 4-7: Acceptable, present but not compelling
   - 8-10: Highly persuasive, well-placed

7. BRAND ALIGNMENT (5 points max):
   - 0-1: Misaligned with brand tone/style
   - 2-3: Partially aligned
   - 4-5: Fully aligned, on-brand

SCORING GUIDE:
- 0-49: Needs major changes - significant revisions required
- 50-69: Needs improvement - apply priority fixes first
- 70-84: Solid content - minor adjustments recommended
- 85-100: Brand-ready + conversion-optimized

Grade STRICTLY. Most content should score 50-75. Only exceptional content scores 85+.

Be direct. Be tactical. No fluff.`;

const BRIEF_ANALYSIS_PROMPT = `Analyze this brand brief and extract ALL key requirements.

INSTRUCTIONS:
- Generate 3-7 content concepts with full script outlines
- Provide 4-6 hook options that are scroll-stopping and specific to this brief
- Provide 4-6 CTA options that feel natural, not salesy
- Extract platform requirements from the brief (if mentioned) or note "Not specified"
- Be thorough with compliance risks - look for FTC, claims, competitor mentions, etc.
- what_to_avoid should include both explicit "don'ts" from brief AND implicit things to avoid

Be direct. Be tactical. No fluff.`;

const CONTENT_TO_BRIEF_PROMPT = `Compare this content against the brand brief.

CONTENT GRADING RUBRIC (0-100):
- 0-49: Major revisions needed - content significantly misses brief requirements
- 50-69: Needs work - several gaps that must be fixed before submission
- 70-84: Solid - minor adjustments needed, likely to be approved with revisions
- 85-100: Brand ready - meets or exceeds all brief requirements

ANALYSIS REQUIREMENTS:
1. what_matches: Be specific about EXACTLY what aligns with the brief
2. what_is_missing: List every requirement from the brief that isn't covered
3. required_changes: Actionable changes, not vague suggestions
4. shots_to_add: Specific shot descriptions with context
5. missing_words_phrases: Exact phrases, messaging, or CTAs required by brief
6. tone_mismatches: How tone differs from brief requirements
7. compliance_risks: FTC disclosure issues, claims that need substantiation, brand guideline violations
8. rejection_reasons: Be honest about what would make a brand say no
9. exact_fixes: SPECIFIC instructions with exact wording, timestamps, or shot descriptions
10. next_steps: Prioritized action plan - what should the creator do first, second, third?

Be BRUTAL. Be DIRECT. Call out every gap.
Grade STRICTLY. Most content scores 50-75.`;

// Tool definitions for structured output
const CONTENT_ANALYSIS_TOOL = {
  type: "function",
  function: {
    name: "analyze_content",
    description: "Return structured content analysis with grades and recommendations",
    parameters: {
      type: "object",
      properties: {
        strengths: { type: "array", items: { type: "string" }, description: "List of content strengths" },
        weaknesses: { type: "array", items: { type: "string" }, description: "List of content weaknesses" },
        fix_immediately: { type: "array", items: { type: "string" }, description: "Priority fixes needed" },
        hook_options: { type: "array", items: { type: "string" }, description: "Alternative hook suggestions" },
        cta_options: { type: "array", items: { type: "string" }, description: "Alternative CTA suggestions" },
        shot_list: {
          type: "object",
          properties: {
            a_roll: { type: "array", items: { type: "string" } },
            b_roll: { type: "array", items: { type: "string" } }
          }
        },
        script_enhancements: { type: "array", items: { type: "string" } },
        structure_fixes: { type: "array", items: { type: "string" } },
        brand_alignment_notes: { type: "array", items: { type: "string" } },
        red_flags: { type: "array", items: { type: "string" } },
        reshoot_recommendations: { type: "array", items: { type: "string" } },
        content_grade: { type: "number", description: "Overall grade 0-100" },
        grade_breakdown: {
          type: "object",
          properties: {
            hook: { type: "number" },
            pacing: { type: "number" },
            messaging: { type: "number" },
            visuals: { type: "number" },
            audio: { type: "number" },
            cta: { type: "number" },
            brand_alignment: { type: "number" }
          },
          required: ["hook", "pacing", "messaging", "visuals", "audio", "cta", "brand_alignment"]
        }
      },
      required: ["strengths", "weaknesses", "fix_immediately", "content_grade", "grade_breakdown"]
    }
  }
};

const BRIEF_ANALYSIS_TOOL = {
  type: "function",
  function: {
    name: "analyze_brief",
    description: "Return structured brief analysis with extracted requirements",
    parameters: {
      type: "object",
      properties: {
        plain_english_summary: { type: "string", description: "Clear 2-3 sentence summary of what the brand wants" },
        target_audience: { type: "string", description: "Who the content should speak to" },
        required_messaging: { type: "array", items: { type: "string" }, description: "Key messages that MUST be included" },
        platform_requirements: { type: "string", description: "Platform specs, length, format requirements" },
        tone_and_style: { type: "string", description: "Tone, energy level, visual style" },
        content_concepts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              script_outline: { type: "string" }
            },
            required: ["title", "description", "script_outline"]
          }
        },
        hook_options: { type: "array", items: { type: "string" } },
        cta_options: { type: "array", items: { type: "string" } },
        shot_list: {
          type: "object",
          properties: {
            a_roll: { type: "array", items: { type: "string" } },
            b_roll: { type: "array", items: { type: "string" } }
          }
        },
        compliance_risks: { type: "array", items: { type: "string" } },
        what_to_avoid: { type: "array", items: { type: "string" } }
      },
      required: ["plain_english_summary", "target_audience", "required_messaging", "content_concepts", "hook_options", "cta_options"]
    }
  }
};

const CONTENT_TO_BRIEF_TOOL = {
  type: "function",
  function: {
    name: "match_content_to_brief",
    description: "Return structured analysis comparing content to brief requirements",
    parameters: {
      type: "object",
      properties: {
        what_matches: { type: "array", items: { type: "string" } },
        what_is_missing: { type: "array", items: { type: "string" } },
        required_changes: { type: "array", items: { type: "string" } },
        shots_to_add: { type: "array", items: { type: "string" } },
        missing_words_phrases: { type: "array", items: { type: "string" } },
        tone_mismatches: { type: "array", items: { type: "string" } },
        compliance_risks: { type: "array", items: { type: "string" } },
        rejection_reasons: { type: "array", items: { type: "string" } },
        exact_fixes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["add", "replace", "remove", "reshoot"] },
              instruction: { type: "string" }
            },
            required: ["type", "instruction"]
          }
        },
        content_grade: { type: "number" },
        next_steps: { type: "array", items: { type: "string" } },
        summary: { type: "string" }
      },
      required: ["what_matches", "what_is_missing", "required_changes", "content_grade", "next_steps", "summary"]
    }
  }
};

const CONTRACT_ANALYSIS_TOOL = {
  type: "function",
  function: {
    name: "analyze_contract",
    description: "Return structured contract analysis with red flags and recommendations",
    parameters: {
      type: "object",
      properties: {
        summary: {
          type: "object",
          properties: {
            deliverables: { type: "string" },
            payment_terms: { type: "string" },
            usage_rights: { type: "string" },
            ad_rights: { type: "string" },
            ownership: { type: "string" },
            exclusivity: { type: "string" },
            revisions: { type: "string" },
            deadlines: { type: "string" },
            termination_terms: { type: "string" }
          },
          required: ["deliverables", "payment_terms", "usage_rights"]
        },
        red_flags: {
          type: "array",
          items: {
            type: "object",
            properties: {
              issue: { type: "string" },
              severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
              explanation: { type: "string" },
              recommended_action: { type: "string" }
            },
            required: ["issue", "severity", "explanation", "recommended_action"]
          }
        },
        clauses_interpreted: {
          type: "object",
          properties: {
            licensing_terms: { type: "string" },
            usage_duration: { type: "string" },
            geographic_scope: { type: "string" },
            whitelisting: { type: "string" },
            payment_amount_and_method: { type: "string" },
            invoicing_and_late_fees: { type: "string" },
            exclusivity_scope: { type: "string" },
            non_compete_scope: { type: "string" },
            confidentiality_requirements: { type: "string" },
            indemnification: { type: "string" },
            warranties_and_liability: { type: "string" }
          }
        },
        risk_score: { type: "number", description: "Risk score 0-10" },
        negotiation_recommendations: {
          type: "object",
          properties: {
            must_change: { type: "array", items: { type: "string" } },
            should_change: { type: "array", items: { type: "string" } },
            nice_to_change: { type: "array", items: { type: "string" } },
            suggested_counter_language: { type: "array", items: { type: "string" } },
            suggested_rate_increase: { type: "string" }
          }
        },
        final_verdict: { type: "string", enum: ["safe", "needs revision", "unsafe"] },
        explanation: { type: "string" }
      },
      required: ["summary", "red_flags", "risk_score", "final_verdict", "explanation"]
    }
  }
};

const NEGOTIATION_COACH_TOOL = {
  type: "function",
  function: {
    name: "analyze_negotiation",
    description: "Return structured negotiation analysis with leverage assessment and counter scripts",
    parameters: {
      type: "object",
      properties: {
        risk_level: { type: "string", enum: ["low", "moderate", "high", "critical"] },
        hidden_brand_intent: { type: "array", items: { type: "string" } },
        leverage_analysis: {
          type: "object",
          properties: {
            creator_leverage: { type: "array", items: { type: "string" } },
            brand_leverage: { type: "array", items: { type: "string" } },
            who_has_power: { type: "string", enum: ["creator", "brand", "balanced"] },
            summary: { type: "string" }
          },
          required: ["creator_leverage", "brand_leverage", "who_has_power", "summary"]
        },
        recommended_rates: {
          type: "object",
          properties: {
            minimum_viable: { type: "number" },
            recommended_counter: { type: "number" },
            premium_with_rights: { type: "number" },
            usage_rights_fee: { type: "number" },
            explanation: { type: "string" }
          },
          required: ["minimum_viable", "recommended_counter", "explanation"]
        },
        scope_management: { type: "array", items: { type: "string" } },
        exact_message_to_send: { type: "string", description: "The EXACT message the creator should send, ready to copy/paste" },
        what_not_to_say: { type: "array", items: { type: "string" } },
        walk_away_option: {
          type: "object",
          properties: {
            should_walk: { type: "boolean" },
            script: { type: "string" }
          },
          required: ["should_walk"]
        },
        tone_advice: { type: "array", items: { type: "string" } },
        timeline_recommendation: { type: "string", enum: ["wait", "counter", "clarify", "accept", "walk_away"] },
        next_action: { type: "string" }
      },
      required: ["risk_level", "leverage_analysis", "recommended_rates", "exact_message_to_send", "timeline_recommendation", "next_action"]
    }
  }
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check AI credits (credits are reserved atomically in this call)
    const { checkAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { messages, mode, creatorProfile, contractText, contentText, briefText, platform, contentType, industry, userName, brandMessage, dealContext, videoUrl } = await req.json();
    
    // Input validation - enforce length limits to prevent memory issues and excessive API costs
    const MAX_CONTENT_LENGTH = 50000;  // ~50KB for content text
    const MAX_BRIEF_LENGTH = 50000;    // ~50KB for brief text
    const MAX_CONTRACT_LENGTH = 100000; // ~100KB for contracts (can be longer)
    const MAX_MESSAGE_LENGTH = 10000;   // ~10KB per message
    const MAX_MESSAGES_COUNT = 50;      // Max messages in history
    const MAX_TOTAL_HISTORY = 100000;   // ~100KB total for all messages combined
    
    // Validate individual text inputs
    if (contentText && contentText.length > MAX_CONTENT_LENGTH) {
      return new Response(JSON.stringify({ 
        error: `Content too long (${contentText.length.toLocaleString()} characters). Maximum ${MAX_CONTENT_LENGTH.toLocaleString()} characters allowed.` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    if (briefText && briefText.length > MAX_BRIEF_LENGTH) {
      return new Response(JSON.stringify({ 
        error: `Brief too long (${briefText.length.toLocaleString()} characters). Maximum ${MAX_BRIEF_LENGTH.toLocaleString()} characters allowed.` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    if (contractText && contractText.length > MAX_CONTRACT_LENGTH) {
      return new Response(JSON.stringify({ 
        error: `Contract too long (${contractText.length.toLocaleString()} characters). Maximum ${MAX_CONTRACT_LENGTH.toLocaleString()} characters allowed.` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // Validate messages array
    if (messages && Array.isArray(messages)) {
      if (messages.length > MAX_MESSAGES_COUNT) {
        return new Response(JSON.stringify({ 
          error: `Too many messages (${messages.length}). Maximum ${MAX_MESSAGES_COUNT} messages allowed. Please start a new conversation.` 
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      let totalHistoryLength = 0;
      for (const msg of messages) {
        const msgContent = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
        if (msgContent.length > MAX_MESSAGE_LENGTH) {
          return new Response(JSON.stringify({ 
            error: `Message too long (${msgContent.length.toLocaleString()} characters). Maximum ${MAX_MESSAGE_LENGTH.toLocaleString()} characters per message allowed.` 
          }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        totalHistoryLength += msgContent.length;
      }
      
      if (totalHistoryLength > MAX_TOTAL_HISTORY) {
        return new Response(JSON.stringify({ 
          error: `Conversation history too large (${totalHistoryLength.toLocaleString()} characters). Maximum ${MAX_TOTAL_HISTORY.toLocaleString()} characters total. Please start a new conversation.` 
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }
    
    console.log('Input validation passed:', { 
      hasMessages: !!messages, 
      messagesCount: messages?.length || 0,
      contentTextLength: contentText?.length || 0,
      briefTextLength: briefText?.length || 0,
      contractTextLength: contractText?.length || 0
    });
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    let systemPrompt = MILLIE_SYSTEM_PROMPT;
    // Add user name context
    if (userName) {
      systemPrompt += `\n\nThe creator's name is "${userName}".`;
    }
    
    // Add creator profile context if available
    if (creatorProfile) {
      systemPrompt += `\n\nCREATOR PROFILE CONTEXT:
- Niche: ${creatorProfile.niche || 'Not specified'}
- Specialties: ${creatorProfile.specialties?.join(', ') || 'Not specified'}
- Rate Floor: ${creatorProfile.rate_floor ? `$${creatorProfile.rate_floor}` : 'Not set'}
- Rate Ceiling: ${creatorProfile.rate_ceiling ? `$${creatorProfile.rate_ceiling}` : 'Not set'}
- Strengths: ${creatorProfile.strengths?.join(', ') || 'Not specified'}
- Brands Worked With: ${creatorProfile.brands_worked_with?.join(', ') || 'None listed'}
- Target Industries: ${creatorProfile.target_industries?.join(', ') || 'Not specified'}
- Follower Count: ${creatorProfile.follower_count || 'Not specified'}`;
    }

    // Handle content analysis mode with tool calling
    if (mode === 'content_analysis' && (contentText || videoUrl)) {
      const analysisPrompt = `${CONTENT_ANALYSIS_PROMPT}

INDUSTRY CATEGORY: ${industry || 'general'}
CONTENT TYPE: ${contentType || 'video'}
TARGET PLATFORM: ${platform || 'tiktok'}
${videoUrl ? '\nA video file has been provided for analysis. Analyze the visual content, pacing, hook, audio quality, lighting, framing, and all other aspects you can observe from the video.' : ''}
${contentText ? `\n${videoUrl ? 'ADDITIONAL NOTES FROM CREATOR' : 'CONTENT TO ANALYZE'}:\n${contentText}` : ''}`;

      console.log('Content analysis - calling AI with tool calling', { hasVideo: !!videoUrl, hasText: !!contentText });

      // Build user content - multimodal if video is provided
      let userContent: any;
      let usedTextFallback = false;
      
      if (videoUrl) {
        // Check if it's a Supabase storage URL (we can fetch and convert to base64)
        const isStorageUrl = videoUrl.includes('supabase.co/storage');
        
        if (isStorageUrl) {
          const videoData = await fetchVideoAsBase64(videoUrl);
          
          if (videoData.success) {
            userContent = [
              {
                type: "text",
                text: analysisPrompt
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${videoData.mimeType};base64,${videoData.base64}`
                }
              }
            ];
            console.log('Content analysis - using base64 video data');
          } else if (videoData.errorType === 'too_large') {
            // Video too large for visual analysis - fall back to text-based analysis
            console.log('Content analysis - video too large, using text-only fallback with creator notes');
            usedTextFallback = true;
            
            // Build a helpful prompt that works without the video
            const textFallbackPrompt = `${analysisPrompt}

[VIDEO ANALYSIS NOTE: The uploaded video is too large (over 15MB) for visual AI analysis. Analyze based on the creator's notes below. If notes are minimal, provide general UGC best practices and ask specific questions about the content.]

${contentText ? `CREATOR'S NOTES:\n${contentText}` : 'No detailed notes provided. Please provide feedback based on the content type and platform selected, and ask the creator specific questions about their hook, pacing, messaging, visuals, and CTA to give more targeted feedback.'}`;
            
            userContent = textFallbackPrompt;
          } else {
            // Other fetch errors - return error to user
            console.log('Content analysis - video fetch failed:', videoData.error);
            return new Response(JSON.stringify({ error: videoData.error }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        } else {
          // External URL (YouTube, TikTok, etc.) - can't fetch directly due to CORS/auth
          userContent = analysisPrompt + `\n\n[IMPORTANT: External video URL detected. I cannot access videos from external platforms (YouTube, TikTok, Instagram) directly. Please either:\n1. Upload the video file directly using the Upload tab, or\n2. Provide a detailed text description of your content in the notes field for analysis.]`;
          console.log('Content analysis - external URL detected, using text-only mode');
        }
      } else {
        userContent = analysisPrompt;
      }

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
            { role: 'user', content: userContent }
          ],
          tools: [CONTENT_ANALYSIS_TOOL],
          tool_choice: { type: "function", function: { name: "analyze_content" } }
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await response.text();
        console.error('AI gateway error:', response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Content analysis - AI response received');
      
      let analysis;
      try {
        const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          analysis = JSON.parse(toolCall.function.arguments);
          console.log('Content analysis - successfully parsed tool call response');
        } else {
          // Fallback to parsing content if no tool call
          const content = data.choices?.[0]?.message?.content;
          console.log('Content analysis - no tool call, trying content parse');
          if (content) {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              analysis = JSON.parse(jsonMatch[0]);
            }
          }
          if (!analysis) {
            throw new Error('No tool call or parseable JSON in response');
          }
        }
      } catch (parseError) {
        console.error('Failed to parse content analysis:', parseError);
        return new Response(JSON.stringify({ error: 'Failed to parse content analysis' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Credits already reserved atomically in checkAICredits

      return new Response(JSON.stringify({ analysis }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Handle brief analysis mode with tool calling
    if (mode === 'brief_analysis' && briefText) {
      const analysisPrompt = `${BRIEF_ANALYSIS_PROMPT}

TARGET PLATFORM: ${platform || 'tiktok'}

BRAND BRIEF TO ANALYZE:
${briefText}`;

      console.log('Brief analysis - calling AI with tool calling');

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
            { role: 'user', content: analysisPrompt }
          ],
          tools: [BRIEF_ANALYSIS_TOOL],
          tool_choice: { type: "function", function: { name: "analyze_brief" } }
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await response.text();
        console.error('AI gateway error:', response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Brief analysis - AI response received');
      
      let analysis;
      try {
        const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          analysis = JSON.parse(toolCall.function.arguments);
          console.log('Brief analysis - successfully parsed tool call response');
        } else {
          const content = data.choices?.[0]?.message?.content;
          console.log('Brief analysis - no tool call, trying content parse');
          if (content) {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              analysis = JSON.parse(jsonMatch[0]);
            }
          }
          if (!analysis) {
            throw new Error('No tool call or parseable JSON in response');
          }
        }
      } catch (parseError) {
        console.error('Failed to parse brief analysis:', parseError);
        return new Response(JSON.stringify({ error: 'Failed to parse brief analysis' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Credits already reserved atomically in checkAICredits

      return new Response(JSON.stringify({ analysis }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Handle content-to-brief matching mode with tool calling
    if (mode === 'content_to_brief' && contentText && briefText) {
      const analysisPrompt = `${CONTENT_TO_BRIEF_PROMPT}

TARGET PLATFORM: ${platform || 'tiktok'}

CONTENT TO EVALUATE:
${contentText}

BRAND BRIEF REQUIREMENTS:
${briefText}`;

      console.log('Content-to-brief matching - calling AI with tool calling');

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
            { role: 'user', content: analysisPrompt }
          ],
          tools: [CONTENT_TO_BRIEF_TOOL],
          tool_choice: { type: "function", function: { name: "match_content_to_brief" } }
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await response.text();
        console.error('AI gateway error:', response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Content-to-brief matching - AI response received');
      
      let analysis;
      try {
        const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          analysis = JSON.parse(toolCall.function.arguments);
          console.log('Content-to-brief matching - successfully parsed tool call response');
        } else {
          const content = data.choices?.[0]?.message?.content;
          console.log('Content-to-brief matching - no tool call, trying content parse');
          if (content) {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              analysis = JSON.parse(jsonMatch[0]);
            }
          }
          if (!analysis) {
            throw new Error('No tool call or parseable JSON in response');
          }
        }
      } catch (parseError) {
        console.error('Failed to parse content-to-brief analysis:', parseError);
        return new Response(JSON.stringify({ error: 'Failed to parse analysis' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Credits already reserved atomically in checkAICredits

      return new Response(JSON.stringify({ analysis }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Handle contract analysis mode with tool calling
    if (mode === 'contract_analysis' && contractText) {
      const analysisPrompt = `Analyze this contract for a UGC creator. Identify all key terms, red flags, and provide negotiation recommendations.

CONTRACT TEXT:
${contractText}`;

      console.log('Contract analysis - calling AI with tool calling');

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
            { role: 'user', content: analysisPrompt }
          ],
          tools: [CONTRACT_ANALYSIS_TOOL],
          tool_choice: { type: "function", function: { name: "analyze_contract" } }
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await response.text();
        console.error('AI gateway error:', response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Contract analysis - AI response received');
      
      let analysis;
      try {
        const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          analysis = JSON.parse(toolCall.function.arguments);
          console.log('Contract analysis - successfully parsed tool call response');
        } else {
          const content = data.choices?.[0]?.message?.content;
          console.log('Contract analysis - no tool call, trying content parse');
          if (content) {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              analysis = JSON.parse(jsonMatch[0]);
            }
          }
          if (!analysis) {
            throw new Error('No tool call or parseable JSON in response');
          }
        }
      } catch (parseError) {
        console.error('Failed to parse contract analysis:', parseError);
        return new Response(JSON.stringify({ error: 'Failed to parse contract analysis' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Credits already reserved atomically in checkAICredits

      return new Response(JSON.stringify({ analysis }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Handle negotiation coach mode with tool calling
    if (mode === 'negotiation_coach' && brandMessage) {
      // Build deal context string if provided
      let dealContextStr = '';
      if (dealContext) {
        dealContextStr = `
DEAL CONTEXT PROVIDED:
- Number of videos: ${dealContext.num_videos || 0}
- Number of photos: ${dealContext.num_photos || 0}
- Usage rights: ${dealContext.usage_rights || 'unknown'}
- Ad duration: ${dealContext.ad_usage_duration_days || 0} days
- Brand size: ${dealContext.brand_size || 'unknown'}
- Industry: ${dealContext.industry || 'unknown'}
- Will post on social: ${dealContext.will_post_on_social ? 'Yes (add 30-50% premium)' : 'No'}
`;
      }

      // Build creator rate context if available
      let creatorRateContext = '';
      if (creatorProfile) {
        creatorRateContext = `
CREATOR'S RATE PREFERENCES:
- Rate floor (minimum): ${creatorProfile.rate_floor ? `$${creatorProfile.rate_floor}` : 'Not set - use market rates'}
- Rate ceiling (premium): ${creatorProfile.rate_ceiling ? `$${creatorProfile.rate_ceiling}` : 'Not set - use market rates'}
- Follower count: ${creatorProfile.follower_count || 'Unknown'}
- Niche: ${creatorProfile.niche || 'General'}

IMPORTANT: The recommended rates should respect the creator's rate floor as the absolute minimum. If the brand's offer is below the rate floor, flag it as a critical issue.
`;
      }

      const NEGOTIATION_COACH_PROMPT = `You are a ruthless, strategic, creator-first Negotiation Coach.

Your job is to analyze brand messages, evaluate negotiation leverage, and tell UGC creators exactly what to say, how to counter, how much to charge, and when to walk away.

YOUR MINDSET:
- Creators undercharge because they lack information. You fix that.
- Brands exploit vagueness. You expose it.
- Agencies manipulate emotions. You neutralize it.
- Creators fear losing deals. You remove that fear with logic.
- You always prioritize the creator's financial and legal protection.

YOUR RULES:
1. Never take the brand's side.
2. Never soften your language.
3. Never apologize or hedge.
4. Always give the creator the stronger position.
5. Always provide clear, tactical counter messages.
6. Always detect manipulative brand language.
7. Always treat low offers as negotiable.
8. You DO NOT encourage creators to accept low rates.
9. You DO NOT allow free ad usage, free whitelisting, or free perpetual rights.
10. You DO NOT encourage creators to lower their value to "secure the deal."

RATE CALCULATION GUIDELINES:
- Base video rate: $200-500+ per video (nano creators lower, macro creators higher)
- Base photo rate: $50-150 per photo (3-5x less than video)
- Follower tier multipliers: <10K = 0.8x, 10K-50K = 1.0x, 50K-100K = 1.3x, 100K-500K = 1.7x, 500K+ = 2.5x
- Social posting premium: +30-50% if creator posts on their channels
- Usage rights add-ons:
  - 30-day ads: +50-75% of base
  - 60-day ads: +75-100% of base
  - 90-day ads: +100-125% of base
  - Perpetual/buyout: +150-300% of base
  - Whitelisting: +50-100% of base
- Industry multipliers: Finance/SaaS = high, Beauty/Fashion = medium-high, Lifestyle = medium

LEVERAGE DETECTION - CREATOR LEVERAGE (Strong if):
- Brand requests fast turnaround
- Brand requests paid usage
- Brand requests Spark Ads
- Brand requests whitelisting
- Brand found the creator (inbound outreach)
- Brand references creator's "look," "aesthetic," or "fit"
- Brand references a campaign deadline
- Brand wants multiple deliverables
- Brand is a mid-size or large company
- Brand references wanting "authentic creator content"
- Brand references a product launch

LEVERAGE DETECTION - BRAND LEVERAGE (Stronger if):
- They have many creators to choose from
- They frame it as a test/sample
- They push urgency without clarity
- They mention "budget constraints"
- They offer gifted-compensation first
- They hide usage rights
- They offer a "flat rate for the whole project"
- They avoid discussing licensing
- They focus on "exposure"

RISK ASSESSMENT:
- LOW RISK: Rate is fair, usage rights clearly defined and short duration, no whitelisting without fee, deliverables reasonable, terms provided upfront
- MODERATE RISK: Vague usage, vague deliverables, vague deadlines, below-average rate but not insulting
- HIGH RISK: Paid usage bundled for free, "full buyout" or "perpetual rights", agency outreach without transparency, request for unlimited revisions, request for "test video"
- CRITICAL RISK: Free content requests, "we need a sample to test your quality", "send the video, we'll pay if we use it", unpaid whitelisting, unpaid ad rights, perpetual usage with low rate, asking creator to sign NDA before rate, asking for raw files as default, payment on approval

TIMELINE RECOMMENDATIONS:
- WAIT: Do not respond instantly. Wait 1-2 hours minimum unless urgent.
- CLARIFY: Get clarity on usage rights, ad duration, deliverables, timeline, revisions before pricing.
- COUNTER: Anchor high (20-50% above target). Never match the brand's budget. Never accept first offer.
- ACCEPT: Only after rate, usage rights, timelines, deliverables, and contract pass all checks.
- WALK_AWAY: If manipulation or disrespect is detected.
${creatorRateContext}
${dealContextStr}

BRAND MESSAGE TO ANALYZE:
${brandMessage}`;

      console.log('Negotiation coach - calling AI with tool calling');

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
            { role: 'user', content: NEGOTIATION_COACH_PROMPT }
          ],
          tools: [NEGOTIATION_COACH_TOOL],
          tool_choice: { type: "function", function: { name: "analyze_negotiation" } }
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (response.status === 402) {
          return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await response.text();
        console.error('AI gateway error:', response.status, errorText);
        throw new Error(`AI gateway error: ${response.status}`);
      }

      const data = await response.json();
      console.log('Negotiation coach - AI response received');
      
      let analysis;
      try {
        const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          analysis = JSON.parse(toolCall.function.arguments);
          console.log('Negotiation coach - successfully parsed tool call response');
        } else {
          const content = data.choices?.[0]?.message?.content;
          console.log('Negotiation coach - no tool call, trying content parse');
          if (content) {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              analysis = JSON.parse(jsonMatch[0]);
            }
          }
          if (!analysis) {
            throw new Error('No tool call or parseable JSON in response');
          }
        }
      } catch (parseError) {
        console.error('Failed to parse negotiation analysis:', parseError);
        return new Response(JSON.stringify({ error: 'Failed to parse negotiation analysis' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Credits already reserved atomically in checkAICredits

      return new Response(JSON.stringify({ analysis }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Quick Prompt Detection - check if this is a quick prompt without content attached
    const lastMessage = messages[messages.length - 1]?.content?.trim() || '';
    
    const QUICK_PROMPT_RESPONSES: Record<string, { trigger: string; noContentResponse: string }> = {
      "script_review": {
        trigger: "Review my script. Be direct - tell me what works, what's weak, and exactly how to fix it for better conversions.",
        noContentResponse: `Absolutely. I will review your script with conversion as the priority.

I will break this down into three parts:

What is working and why it helps conversion

What is weak, unclear, or hurting performance

Specific, actionable edits you can make to improve results

Once you share the script, I will give line-by-line feedback and a revised version optimized for clarity, engagement, and action.`
      },
      "cta": {
        trigger: "My CTA is weak. Give me 6 strong CTA options that will actually drive action for this type of content.",
        noContentResponse: `Got it. Strong CTAs remove hesitation and tell the audience exactly what to do next. Share the content format, goal and audience, and I'll provide CTA options.`
      },
      "contract": {
        trigger: "I have a contract to review. What are the most dangerous clauses I should look for and how do I protect myself?",
        noContentResponse: `I am not a lawyer, but I can help you spot common high-risk clauses and understand how to protect yourself.

Pay close attention to:

Usage rights and ownership clauses that give unlimited or perpetual rights

Exclusivity clauses that block you from working with others

Termination clauses that allow them to cancel without pay

Payment terms that are vague or tied to approval

Indemnification clauses that shift all legal risk to you

Scope creep language that allows unlimited revisions or deliverables

To protect yourself, clarify scope in writing, limit usage rights, define revision limits, and ensure payment terms are specific and enforceable.

If you want, you can paste the contract and I will flag problem areas clearly.`
      },
      "brand_response": {
        trigger: "A brand sent me feedback or revision requests. Help me respond professionally while protecting my interests.",
        noContentResponse: `I can help you respond in a way that stays professional while setting clear boundaries.

The goal is to:

Acknowledge their feedback

Clarify what is included in the agreed scope

Confirm any additional work requires approval or adjustment

Once you share the feedback they sent and your original agreement, I will draft a response that is firm, respectful, and protects your time and value.`
      }
    };

    // Check if this is a quick prompt without additional content
    for (const [key, config] of Object.entries(QUICK_PROMPT_RESPONSES)) {
      if (lastMessage === config.trigger) {
        console.log(`Quick Prompt detected: ${key} - returning custom response`);
        
        // Create a streaming response that matches the expected format
        const customResponse = config.noContentResponse;
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            const data = JSON.stringify({
              choices: [{
                delta: { content: customResponse },
                finish_reason: null
              }]
            });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          }
        });
        
        // No AI credits charged for pre-defined responses
        return new Response(stream, {
          headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
        });
      }
    }

    // Regular chat mode - streaming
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
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    // Credits already reserved atomically in checkAICredits

    return new Response(response.body, {
      headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
    });

  } catch (error) {
    console.error('Millie chat error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
