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

    const { profile, categories, contentTypes, pricing, dealRange, type, followUpNumber, previousSubject, brandName, engagementMetrics, templateStyle, portfolioUrl, creatorStrengths } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    let systemPrompt: string;
    let userPrompt: string;

    // Template style guidance
    const templateGuidance = templateStyle ? `
IMPORTANT - Use this tone and approach: "${templateStyle.name}"
Style guidance: ${templateStyle.style}
` : '';

    // Anti-placeholder instruction to prevent AI from generating incomplete emails
    const antiPlaceholderRule = `
CRITICAL RULES - VIOLATION MEANS COMPLETE FAILURE:
1. ABSOLUTELY NEVER use square brackets [] for placeholders like "[insert X]", "[specific product]", "[add details]", "[your example]"
2. NEVER use curly braces with text inside like "{{your specific example}}" or "{customize this}"
3. NEVER use phrases like "insert language here", "add your content", "fill in this section", "customize this", or similar
4. If you don't have specific brand info, write generic but professional content that still sounds natural
5. The email must be 100% complete and ready to send WITHOUT ANY human editing
6. Example of WRONG: "Your recent [specific product or ad that stood out] campaign..."
7. Example of RIGHT: "Your recent marketing campaign really caught my attention..."
8. Example of WRONG: "I noticed your [insert recent campaign] performed well"
9. Example of RIGHT: "I noticed your brand has been growing on social media"
10. ANY email containing square brackets [] (except merge tags like {{brand_name}}) is INVALID
`;

    // Track which metric tags have data (used for post-processing)
    let availableMetricTags: string[] = [];

    if (type === 'followup') {
      // Generate follow-up email
      systemPrompt = `You are an expert email copywriter specializing in follow-up emails for UGC creators. Create compelling, friendly follow-up emails that help creators get responses from brands. Keep emails concise (80-120 words), professional yet warm, and focused on providing value.${templateStyle ? ` Apply the "${templateStyle.name}" approach throughout.` : ''}

${antiPlaceholderRule}`;

      userPrompt = `Create a follow-up email ${followUpNumber > 1 ? `(follow-up #${followUpNumber})` : ''} for a UGC creator who previously pitched a brand.
${templateGuidance}
Creator Info:
- Name: ${profile?.full_name || 'UGC Creator'}
- Categories: ${categories?.join(', ') || 'UGC'}
- Content Types: ${contentTypes?.join(', ') || 'video, photo'}

Previous email subject: "${previousSubject || 'Partnership Opportunity'}"
${brandName ? `Brand being contacted: ${brandName}` : ''}

Requirements:
1. Subject should be a reply-style subject or attention-grabbing follow-up (use merge tags: {{brand_name}})
2. Email body should:
   - Be warm and friendly, not pushy
   - Reference the previous email briefly
   - ${followUpNumber === 1 ? 'Add new value (mention specific content ideas, recent work, or timely opportunity)' : followUpNumber === 2 ? 'Be shorter and more direct, offer to make scheduling easier' : 'Be a final, polite nudge with an easy yes/no question'}
   - Keep it 80-120 words max
   - Use merge tags: {{brand_name}}, {{decision_maker}}
3. Tone: ${followUpNumber === 1 ? 'Helpful and enthusiastic' : followUpNumber === 2 ? 'Friendly and accommodating' : 'Respectful and understanding'}
4. CRITICAL: Write a complete email that is ready to send. Do NOT include any placeholder text or brackets that require human input.

Return in this exact JSON format:
{
  "subject": "subject line here",
  "body": "email body here"
}`;
    } else {
      // Generate initial email with template style
      let styleInstructions = '';
      if (templateStyle) {
        switch (templateStyle.id) {
          case 'initial-outreach':
            styleInstructions = `
Style: Professional and warm introduction
- Start with a genuine compliment about the brand
- Introduce yourself naturally and briefly
- Explain your UGC expertise in 1-2 sentences
- End with a soft, no-pressure call-to-action`;
            break;
          case 'value-first':
            styleInstructions = `
Style: Lead with specific value
- Open with a concrete content idea for their brand (be specific!)
- Show you understand their products/audience
- Briefly mention your relevant experience
- The "ask" should feel secondary to the value you're offering`;
            break;
          case 'problem-solution':
            styleInstructions = `
Style: Problem-Solution framework
- Identify a specific challenge the brand might face (content gaps, engagement, authenticity)
- Present UGC as the solution to this problem
- Show how you specifically can help solve it
- Include a relevant example or case study`;
            break;
          case 'social-proof':
            styleInstructions = `
Style: Leverage social proof
- Open with your most impressive metric or collaboration
- Mention 1-2 recognizable brands you've worked with (or results achieved)
- Let results speak for themselves
- Position working with you as joining a proven track record`;
            break;
          case 'educational':
            styleInstructions = `
Style: Educational/thought leadership approach
- Start with an interesting industry insight or trend
- Share something valuable they might not know
- Naturally connect this insight to how you can help
- Position yourself as knowledgeable, not salesy`;
            break;
          default:
            styleInstructions = '';
        }
      }

      systemPrompt = `You are an expert email copywriter specializing in UGC creator pitch emails. Create compelling, personalized cold email TEMPLATES that help creators land brand partnerships. Keep emails concise (150-200 words), professional, and focused on value proposition.${templateStyle ? ` Apply the "${templateStyle.name}" tone and approach throughout the email.` : ''}

EMAIL FORMATTING RULES - MUST FOLLOW EXACTLY:
- The greeting (e.g., "Hi {{decision_maker}},") MUST be on its own line, followed by a blank line (\\n\\n)
- Structure the email in EXACTLY 3 SHORT paragraphs:
  - Paragraph 1 (2-3 sentences MAX): Introduction and hook
  - Paragraph 2 (2-3 sentences MAX): Value proposition, metrics, experience
  - Paragraph 3 (2-3 sentences MAX): CTA, portfolio link if provided
- EACH PARAGRAPH MUST be separated by a blank line (\\n\\n)
- The sign-off MUST be on its own line after a blank line
- Use DOUBLE NEWLINES (\\n\\n) between EVERY section
- TOTAL email body should be 6-9 sentences maximum
- If you write more than 3 sentences without a \\n\\n break, you have FAILED

OUTPUT EXAMPLE (follow this EXACT structure):
"Hi {{decision_maker}},\\n\\nI'm [name], a [niche] creator. I've been impressed with {{brand_name}}'s approach to [area].\\n\\nI specialize in [content type] with [metric]. I've worked with [X] brands delivering [result].\\n\\nWould love to create content for {{brand_name}}. Check out my work: [portfolio]. Open to a quick chat?\\n\\nBest,\\n{{creator_name}}"

MERGE TAGS ARE MANDATORY - THIS IS A TEMPLATE FOR BULK SENDING:
- You MUST use {{brand_name}} instead of writing ANY actual brand name (never "Vitamin Shoppe", "Nike", etc.)
- You MUST use {{decision_maker}} for the recipient's first name greeting (never "Allie", "John", "Sarah", etc.)
- The output must be a TEMPLATE that works for ANY brand, not content for ONE specific brand
- Example of WRONG: "Hi Allie, I've been following Vitamin Shoppe's commitment..."
- Example of RIGHT: "Hi {{decision_maker}},\\n\\nI've been following {{brand_name}}'s commitment..."
- If I see ANY actual brand name or person's first name hardcoded in your output, it is INVALID

CRITICAL RULES - VIOLATION MEANS COMPLETE FAILURE:
1. ABSOLUTELY NEVER use square brackets [] for placeholders like "[insert X]", "[specific product]", "[add details]"
2. NEVER use curly braces with text inside like "{{your specific example}}" or "{customize this}"
3. If you don't have specific brand info, write generic but professional content that sounds natural
4. The email must be 100% complete and ready to send WITHOUT ANY human editing
5. Example of WRONG: "Your recent [specific product or ad] campaign..."
6. Example of RIGHT: "Your recent marketing campaign really caught my attention..."
7. ANY email containing square brackets [] (except merge tags) is INVALID`;

      // Build engagement metrics section if provided - ONLY include metrics that have ACTUAL REAL values
      let metricsSection = '';
      console.log('[generate-email-template] Engagement metrics received:', JSON.stringify(engagementMetrics));
      
      if (engagementMetrics) {
        const metricLines: string[] = [];
        
        // Parse values carefully - they might be strings or numbers
        const totalViews = typeof engagementMetrics.totalViews === 'number' 
          ? engagementMetrics.totalViews 
          : parseFloat(engagementMetrics.totalViews) || 0;
        const avgEngagement = typeof engagementMetrics.avgEngagement === 'number'
          ? engagementMetrics.avgEngagement
          : parseFloat(engagementMetrics.avgEngagement) || 0;
        const brandsWorkedWith = typeof engagementMetrics.brandsWorkedWith === 'number'
          ? engagementMetrics.brandsWorkedWith
          : parseInt(engagementMetrics.brandsWorkedWith) || 0;
        const contentPieces = typeof engagementMetrics.contentPieces === 'number'
          ? engagementMetrics.contentPieces
          : parseInt(engagementMetrics.contentPieces) || 0;
        
        console.log('[generate-email-template] Parsed metrics:', { totalViews, avgEngagement, brandsWorkedWith, contentPieces });
        
        // Only add metrics that are actually impressive (non-zero and meaningful)
        if (totalViews > 1000) {
          metricLines.push(`- Total content views: ${totalViews.toLocaleString()}`);
          availableMetricTags.push('{{total_views}}');
        }
        if (avgEngagement > 1) {
          metricLines.push(`- Average engagement rate: ${avgEngagement}%`);
          availableMetricTags.push('{{avg_engagement}}');
        }
        if (brandsWorkedWith > 0) {
          metricLines.push(`- Brands worked with: ${brandsWorkedWith}`);
          availableMetricTags.push('{{brands_worked_with}}');
        }
        if (contentPieces > 5) {
          metricLines.push(`- Content pieces created: ${contentPieces}`);
          availableMetricTags.push('{{content_pieces}}');
        }
        
        console.log('[generate-email-template] Available metric tags:', availableMetricTags);
        
        if (metricLines.length > 0) {
          metricsSection = `
Engagement Metrics (incorporate naturally - these are verified values):
${metricLines.join('\n')}

ONLY use these specific merge tags: ${availableMetricTags.join(', ')}
CRITICAL: Do NOT use any metric merge tags that aren't listed above. If a metric isn't listed, you don't have data for it.
`;
        } else {
          // NO metrics available - explicitly tell AI not to mention metrics
          metricsSection = `
CRITICAL - NO ENGAGEMENT METRICS AVAILABLE:
- Do NOT mention engagement rate, views, content pieces, or any numeric metrics
- Do NOT use {{total_views}}, {{avg_engagement}}, {{brands_worked_with}}, or {{content_pieces}}
- Focus on content quality, creativity, and brand alignment instead
`;
        }
      } else {
        // No engagement metrics object at all
        metricsSection = `
CRITICAL - NO ENGAGEMENT METRICS AVAILABLE:
- Do NOT mention engagement rate, views, content pieces, or any numeric metrics
- Do NOT use {{total_views}}, {{avg_engagement}}, {{brands_worked_with}}, or {{content_pieces}}
- Focus on content quality, creativity, and brand alignment instead
`;
      }

      // Build pricing section if provided
      let pricingSection = '';
      if (pricing && Object.keys(pricing).length > 0) {
        const pricingList = Object.entries(pricing)
          .filter(([_, rate]) => rate && Number(rate) > 0)
          .map(([type, rate]) => `${type}: $${rate}`)
          .join(', ');
        if (pricingList) {
          pricingSection = `
Creator's Rates (mention conversationally, e.g., "I typically create [content type] for around $X" or "My rates start at $X for [type]"):
${pricingList}

IMPORTANT: Weave pricing naturally into the email - don't list rates formally. Mention 1-2 key offerings with approximate pricing to set expectations without sounding transactional.
`;
        }
      }

      // Build content types section
      let contentTypesSection = '';
      if (contentTypes && contentTypes.length > 0) {
        contentTypesSection = `
Content Specialties (describe naturally what you create):
${contentTypes.join(', ')}

IMPORTANT: Don't just list content types - describe them engagingly. For example, instead of "I create videos and photos", say something like "I specialize in creating scroll-stopping short-form videos and lifestyle product photography that drives engagement."
`;
      }

      // Build portfolio section if URL provided
      let portfolioSection = '';
      if (portfolioUrl) {
        portfolioSection = `
PORTFOLIO LINK - CRITICAL INSTRUCTIONS:
- Write "Check out my work here: [PORTFOLIO]" or similar - the actual link will be inserted automatically
- Use ONLY the placeholder [PORTFOLIO] - do NOT write any actual URLs
- NEVER write "https://pittch" or "pittch.ai" or "https://www.pittch" or "www.pittch.ai" or any URL - just use [PORTFOLIO]
- The [PORTFOLIO] placeholder MUST be the LAST thing on its line - start a new paragraph after it
- WRONG: "Check out my work: https://pittch.ai/portfolio/name. Would you be open to a chat?"
- RIGHT: "Check out my work here: [PORTFOLIO]\\n\\nWould you be open to a quick chat?"
- The portfolio line should END its paragraph, then start a NEW paragraph for the call-to-action
`;
      }

      // Build creator strengths section if provided
      let strengthsSection = '';
      if (creatorStrengths && Object.values(creatorStrengths).some(v => v && String(v).trim())) {
        strengthsSection = `
CREATOR'S UNIQUE STRENGTHS (incorporate naturally into the pitch):
${creatorStrengths.uniqueApproach ? `- Unique Approach: ${creatorStrengths.uniqueApproach}` : ''}
${creatorStrengths.pastResults ? `- Notable Results: ${creatorStrengths.pastResults}` : ''}
${creatorStrengths.nicheExpertise ? `- Niche Expertise: ${creatorStrengths.nicheExpertise}` : ''}
${creatorStrengths.contentDifferentiator ? `- Content Differentiator: ${creatorStrengths.contentDifferentiator}` : ''}

IMPORTANT: Use these strengths to make the pitch more compelling and personalized. Don't list them - weave them naturally into the narrative.
`;
      }

      userPrompt = `Create a professional cold email template for a UGC creator to pitch brands with these details:
${templateGuidance}${styleInstructions}

Creator Info:
- Name: ${profile.full_name || 'UGC Creator'}
- Categories: ${categories.join(', ')}
- Deal Range: $${dealRange.min} - $${dealRange.max}
${contentTypesSection}${pricingSection}${metricsSection}${portfolioSection}${strengthsSection}

Requirements:
1. Subject line should be personalized and compelling (use merge tags: {{creator_name}}, {{brand_name}})
2. Email body should:
   - Open with a personalized greeting to {{decision_maker}}
   - Mention the creator's expertise in the category
   - Describe content types in an engaging, conversational way (not a boring list)
   - If pricing is provided, mention rates naturally (e.g., "I typically create X for around $Y" or "My packages start at $X")
   - Highlight value proposition (audience engagement, content quality)
    ${availableMetricTags.length > 0 ? `- Naturally incorporate engagement metrics using ONLY these merge tags: ${availableMetricTags.join(', ')}` : ''}
    ${portfolioUrl ? '- Include the portfolio link naturally near the end of the email (e.g., "Check out my work here: ' + portfolioUrl + '")' : '- Do NOT mention or reference any portfolio, portfolio link, or "view my work" in the email'}
    - Include clear call-to-action
    - Use merge tags: {{creator_name}}, {{category}}, {{brand_name}}, {{decision_maker}}${availableMetricTags.length > 0 ? `, ${availableMetricTags.join(', ')}` : ''}
    - CRITICAL: Do NOT use any merge tags not listed above. If you don't have data for a metric, don't reference it.
3. Keep it conversational but professional - the email should sound like a human wrote it, not marketing copy
4. Length: 150-200 words
5. CRITICAL: Write a complete email that is ready to send. Do NOT include any placeholder text, instructions, or brackets that require human input.

Return in this exact JSON format:
{
  "subject": "subject line here",
  "body": "email body here"
}`;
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
    const content = data.choices[0].message.content;
    
    // Try to parse JSON from the response
    let emailData;
    try {
      // Extract JSON if it's wrapped in markdown code blocks
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : content;
      emailData = JSON.parse(jsonString);
    } catch (e) {
      // Fallback: try to extract subject and body manually
      const lines = content.split('\n');
      emailData = {
        subject: lines.find((l: string) => l.toLowerCase().includes('subject'))?.split(':')[1]?.trim() || "Partnership Opportunity with {{creator_name}}",
        body: content
      };
    }

    // Post-processing: Strip any remaining placeholder patterns the AI may have generated
    const stripPlaceholders = (text: string): string => {
      // Remove [placeholder text] patterns but keep valid merge tags like {{brand_name}}
      return text
        .replace(/\[([^\]]{1,100})\]/g, (match, inner) => {
          // Keep if it looks like a valid link text in markdown context
          if (inner.includes('http') || inner.includes('www.')) return match;
          // Otherwise strip the placeholder, leaving just the inner text made generic
          console.log(`[generate-email-template] Stripped placeholder: ${match}`);
          return '';
        })
        .replace(/\s{2,}/g, ' ') // Clean up multiple spaces
        .trim();
    };

    // Force replace hardcoded greetings back to merge tags (AI sometimes ignores instructions)
    const forceMergeTags = (text: string): string => {
      // Replace common hardcoded greeting patterns with merge tag
      // Matches: "Hi Name," or "Hey Name," or "Hello Name," or "Dear Name,"
      let result = text.replace(/\b(Hi|Hey|Hello|Dear)\s+([A-Z][a-z]{1,15}),/g, (match, greeting, name) => {
        // Don't replace if it's already a merge tag or common non-name words
        const commonWords = ['There', 'Team', 'Everyone', 'All', 'Friend'];
        if (commonWords.includes(name)) return match;
        console.log(`[generate-email-template] Replaced hardcoded name "${name}" with merge tag`);
        return `${greeting} {{decision_maker}},`;
      });
      return result;
    };

    // STEP 0a: Strip orphaned portfolio references when portfolio is disabled
    if (!portfolioUrl && emailData.body) {
      emailData.body = emailData.body
        .replace(/(?:You can |)?(?:view|check out|see|explore) my (?:portfolio|work)(?:\s+here)?[:\s]*(?:\n|$)?/gi, '')
        .replace(/(?:Here'?s|Here is) (?:a link to )?my (?:portfolio|work)[:\s]*(?:\n|$)?/gi, '')
        .replace(/(?:Take a look at|Feel free to (?:check out|view|browse)) my (?:portfolio|work)[:\s]*(?:\n|$)?/gi, '')
        .replace(/\bportfolio\b[:\s]*(?=\n|$)/gi, '')
        .replace(/\n{3,}/g, '\n\n');
      emailData.body = emailData.body.replace(/\s{2,}/g, ' ').trim();
      console.log('[generate-email-template] Stripped orphaned portfolio references (portfolio disabled)');
    }

    // STEP 0b: Clean up any broken AI-generated portfolio URLs FIRST, before formatting
    if (portfolioUrl && emailData.body) {
      // Remove broken URL fragments AGGRESSIVELY before any other processing
      emailData.body = emailData.body
        .replace(/https?:\/\/(?:www\.)?pittch\.(?=\s|$|[.,!?])/gi, '')
        .replace(/https?:\/\/(?:www\.)?pittch(?!\.ai)/gi, '')
        .replace(/(?<![\/])(?:www\.)?pittch\.ai(?!\/portfolio)/gi, '')
        .replace(/https?:\/\/(?:www\.)?pittch\.ai(?!\/portfolio\/[a-zA-Z0-9_-]+)/gi, '');
      // Clean up orphaned "Check out my work here:" with nothing after
      emailData.body = emailData.body.replace(/Check out my work(?:\s+here)?:\s*(?=[.!?\n]|$)/gi, '');
      emailData.body = emailData.body.replace(/\s{2,}/g, ' ');
      console.log('[generate-email-template] After URL cleanup');
    }

    // Normalize email formatting to ensure proper paragraph structure
    const normalizeEmailFormatting = (text: string, portfolioUrl?: string): string => {
      let result = text.trim();
      
      // PROTECT URLs from sentence splitting by replacing with placeholders
      const urls: string[] = [];
      result = result.replace(/https?:\/\/[^\s)]+/g, (match) => {
        urls.push(match);
        return `__URL_${urls.length - 1}__`;
      });
      
      // STEP 1: Remove duplicate "Check out my work" phrases
      // Count occurrences
      const checkWorkMatches = result.match(/check out my work(?:\s+here)?:?\s*/gi) || [];
      if (checkWorkMatches.length > 1) {
        // Keep only the first occurrence
        let firstFound = false;
        result = result.replace(/check out my work(?:\s+here)?:?\s*/gi, (match) => {
          if (!firstFound) {
            firstFound = true;
            return match;
          }
          return ''; // Remove duplicates
        });
      }
      
      // STEP 2: Detect sign-off pattern (Best, Thanks, Cheers, etc.)
      const signoffPatterns = [
        /\b(Best|Thanks|Cheers|Regards|Warm regards|Best regards|All the best|Looking forward|Sincerely),?\s*(\n|$)/i,
        /\b(Best|Thanks|Cheers|Regards),?\s*\n\s*(\{\{creator_name\}\}|[A-Z][a-zA-Z]+)/i,
        /\b(Best|Thanks|Cheers|Regards),?\s+(\{\{creator_name\}\}|[A-Z][a-zA-Z]+)\s*$/i,
      ];
      
      // Find where sign-off starts (look for it inline or at end)
      let signoffIndex = -1;
      let signoffText = '';
      
      // Check for inline sign-off (e.g., "...portfolio-url Best, Name" or "...chat? Best, Name")
      const inlineSignoffMatch = result.match(/([.!?]|__URL_\d+__)\s*(Best|Thanks|Cheers|Regards|Warm regards|Best regards|Sincerely),?\s*(\n?\s*)(\{\{creator_name\}\}|[A-Z][a-zA-Z\s]+)?$/i);
      if (inlineSignoffMatch && inlineSignoffMatch.index !== undefined) {
        signoffIndex = inlineSignoffMatch.index + inlineSignoffMatch[1].length;
        signoffText = result.slice(signoffIndex).trim();
      } else {
        // Check for sign-off on its own line
        const newlineSignoff = result.match(/\n\n?\s*(Best|Thanks|Cheers|Regards|Warm regards|Best regards|Sincerely),?[\s\S]*$/i);
        if (newlineSignoff && newlineSignoff.index !== undefined) {
          signoffIndex = newlineSignoff.index;
          signoffText = newlineSignoff[0].trim();
        }
      }
      
      // STEP 3: Extract greeting
      const greetingMatch = result.match(/^((?:Hi|Hey|Hello|Dear)\s+[^,]+,)\s*/i);
      const greeting = greetingMatch ? greetingMatch[1].trim() : '';
      const afterGreeting = greetingMatch ? result.slice(greetingMatch[0].length) : result;
      
      // STEP 4: Extract body (between greeting and sign-off)
      let body: string;
      if (signoffIndex > 0) {
        const bodyEndIndex = signoffIndex - (greetingMatch ? greetingMatch[0].length : 0);
        body = afterGreeting.slice(0, bodyEndIndex > 0 ? bodyEndIndex : afterGreeting.length).trim();
      } else {
        body = afterGreeting.trim();
        signoffText = '';
      }
      
      // STEP 5: Clean up portfolio URL formatting in body
      if (portfolioUrl) {
        const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const escapedUrl = escapeRegex(portfolioUrl);
        
        // Remove trailing punctuation from URL (check placeholders too)
        body = body.replace(new RegExp(`(${escapedUrl})[.,!?:;]+`, 'gi'), '$1');
        signoffText = signoffText.replace(new RegExp(`(${escapedUrl})[.,!?:;]+`, 'gi'), '$1');
        
        // Remove orphaned "Check out my work here:" with no URL following
        body = body.replace(/check out my work(?:\s+here)?:\s*(?=[.!?\n]|$)/gi, '');
      }
      
      // STEP 6: Split body into paragraphs
      let bodyParagraphs = body.split(/\n\n+/).map(p => p.trim()).filter(p => p);
      
      // If body is still a single block, split by sentences
      if (bodyParagraphs.length === 1) {
        const sentences = body.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(s => s.trim()).filter(s => s) || [body];
        if (sentences.length >= 4) {
          // Split into 3 paragraphs
          const third = Math.ceil(sentences.length / 3);
          bodyParagraphs = [
            sentences.slice(0, third).join(' ').trim(),
            sentences.slice(third, third * 2).join(' ').trim(),
            sentences.slice(third * 2).join(' ').trim(),
          ].filter(p => p);
        } else if (sentences.length === 3) {
          bodyParagraphs = sentences.map(s => s.trim());
        } else if (sentences.length === 2) {
          bodyParagraphs = sentences.map(s => s.trim());
        }
      }
      
      // STEP 7: Format sign-off properly
      let formattedSignoff = '';
      if (signoffText) {
        // Parse sign-off into greeting and name
        const signoffParts = signoffText.match(/^(Best|Thanks|Cheers|Regards|Warm regards|Best regards|Sincerely),?\s*\n?\s*(.*)$/is);
        if (signoffParts) {
          const salutation = signoffParts[1];
          const nameBlock = signoffParts[2].trim();
          formattedSignoff = `${salutation},\n${nameBlock || '{{creator_name}}'}`;
        } else {
          formattedSignoff = signoffText;
        }
      }
      
      // STEP 8: Reconstruct email
      const parts: string[] = [];
      if (greeting) parts.push(greeting);
      parts.push(...bodyParagraphs);
      if (formattedSignoff) parts.push(formattedSignoff);
      
      result = parts.join('\n\n');
      
      // Final cleanup: normalize whitespace
      result = result.replace(/\n{3,}/g, '\n\n').trim();
      
      // RESTORE URLs from placeholders
      urls.forEach((url, i) => {
        result = result.replace(`__URL_${i}__`, url);
      });
      
      return result;
    };

    // Validate merge tag usage and log warning if missing
    const validateMergeTags = (text: string): boolean => {
      const hasBrandTag = text.includes('{{brand_name}}');
      const hasDecisionMakerTag = text.includes('{{decision_maker}}');
      return hasBrandTag || hasDecisionMakerTag;
    };

    if (emailData.subject) {
      emailData.subject = stripPlaceholders(emailData.subject);
    }
    if (emailData.body) {
      emailData.body = stripPlaceholders(emailData.body);
      emailData.body = forceMergeTags(emailData.body);
      
      // Portfolio URL processing BEFORE formatting
      if (portfolioUrl) {
        const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // Replace placeholders with actual URL
        emailData.body = emailData.body
          .replace(/\[PORTFOLIO\]/gi, portfolioUrl)
          .replace(/\[portfolio\s*link\]/gi, portfolioUrl)
          .replace(/\[your\s*portfolio\]/gi, portfolioUrl)
          .replace(/\[portfolio\s*url\]/gi, portfolioUrl);
        
        // If portfolio URL is NOT in the email, insert it BEFORE the sign-off
        if (!emailData.body.includes(portfolioUrl)) {
          console.log('[generate-email-template] Portfolio URL missing, inserting before sign-off');
          
          // Look for inline sign-off first
          const inlineSignoff = emailData.body.match(/([.!?])\s*(Best|Thanks|Cheers|Regards),?\s*(\n?\s*)(\{\{creator_name\}\}|[A-Z][a-zA-Z\s]+)?$/i);
          if (inlineSignoff && inlineSignoff.index !== undefined) {
            const insertPoint = inlineSignoff.index + 1;
            emailData.body = 
              emailData.body.slice(0, insertPoint) + 
              `\n\nCheck out my work here: ${portfolioUrl}` + 
              emailData.body.slice(insertPoint);
          } else {
            // Look for sign-off on its own line
            const signoffRegex = /\n\n((?:Best|Thanks|Cheers|Regards|Warm|Looking|All the best|Sincerely)[,\s])/i;
            const signoffMatch = emailData.body.match(signoffRegex);
            
            if (signoffMatch && signoffMatch.index !== undefined) {
              emailData.body = 
                emailData.body.slice(0, signoffMatch.index) + 
                `\n\nCheck out my work here: ${portfolioUrl}` + 
                emailData.body.slice(signoffMatch.index);
            } else {
              // No sign-off found, append at end
              emailData.body += `\n\nCheck out my work here: ${portfolioUrl}`;
            }
          }
        }
      }
      
      // Now apply formatting with portfolio URL context
      emailData.body = normalizeEmailFormatting(emailData.body, portfolioUrl);
      
      // CRITICAL: Strip any metric merge tags that don't have data
      // This catches cases where AI ignores instructions and uses tags we didn't provide
      const stripUnpopulatedMetricTags = (text: string, availableTags: string[]): string => {
        const allMetricTags = ['{{total_views}}', '{{avg_engagement}}', '{{brands_worked_with}}', '{{content_pieces}}'];
        let result = text;
        
        console.log('[generate-email-template] Stripping unpopulated tags. Available:', availableTags);
        
        for (const tag of allMetricTags) {
          if (!availableTags.includes(tag)) {
            const escapedTag = tag.replace(/[{}]/g, '\\$&');
            console.log(`[generate-email-template] Removing tag ${tag} (not in available list)`);
            
            // Pattern 1: "an average engagement rate of {{tag}}" -> "strong engagement"
            result = result.replace(new RegExp(`an?\\s+average\\s+engagement\\s+rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
            // Pattern 2: "engagement rate of {{tag}}" -> "strong engagement"
            result = result.replace(new RegExp(`engagement\\s+rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
            // Pattern 3: "rate of {{tag}}" -> "strong engagement"
            result = result.replace(new RegExp(`rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
            // Pattern 4: "achieves {{tag}}" -> "achieves strong engagement"
            result = result.replace(new RegExp(`achieves\\s+${escapedTag}%?`, 'gi'), 'achieves strong engagement');
            // Pattern 5: "with {{tag}}" in metrics context -> remove entirely
            result = result.replace(new RegExp(`with\\s+${escapedTag}%?\\s*(engagement)?`, 'gi'), '');
            // Pattern 6: standalone tag with possible % suffix
            result = result.replace(new RegExp(`${escapedTag}%?`, 'gi'), '');
          }
        }
        
        // Clean up orphaned text patterns
        result = result.replace(/,\s*,/g, ',');
        result = result.replace(/of\s*,/g, ',');
        result = result.replace(/an\s+,/g, 'a');
        result = result.replace(/consistently\s+achieves\s*,/g, 'consistently delivers great results,');
        result = result.replace(/My work consistently achieves\s*,/g, 'My work consistently delivers great results,');
        // Clean up double spaces and awkward punctuation
        result = result.replace(/[^\S\n\r]{2,}/g, ' ');
        result = result.replace(/\s+,/g, ',');
        result = result.replace(/\s+\./g, '.');
        result = result.replace(/,\s+and\s+I've/g, ', and I\'ve');
        
        return result.trim();
      };
      
      emailData.body = stripUnpopulatedMetricTags(emailData.body, availableMetricTags || []);
      
      // Log warning if merge tags are still missing after processing
      if (!validateMergeTags(emailData.body)) {
        console.warn('[generate-email-template] Generated content may be missing merge tags - this could cause personalization issues for bulk sends');
      }
    }

    // Credits already reserved atomically in checkAICredits

    return new Response(
      JSON.stringify(emailData),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in generate-email-template:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
