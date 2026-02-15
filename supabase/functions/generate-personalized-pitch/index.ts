import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { brandId, campaignId, decisionMakerId, templateStyle = "professional", portfolioUrl, creatorStrengths } = await req.json();

    if (!brandId || !campaignId) {
      return new Response(
        JSON.stringify({ error: "brandId and campaignId are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user
    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch brand with campaign validation
    const { data: brand, error: brandError } = await supabase
      .from("brands")
      .select(`
        *,
        campaigns!inner(user_id, name, category, content_types)
      `)
      .eq("id", brandId)
      .single();

    if (brandError || !brand) {
      return new Response(
        JSON.stringify({ error: "Brand not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if ((brand.campaigns as any).user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: "Unauthorized access to brand" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch brand enrichment data
    const { data: enrichment } = await supabase
      .from("brand_enrichments")
      .select("*")
      .eq("brand_id", brandId)
      .single();

    // Fetch decision maker (specific or primary)
    let decisionMaker;
    if (decisionMakerId) {
      const { data } = await supabase
        .from("brand_decision_makers")
        .select("*")
        .eq("id", decisionMakerId)
        .single();
      decisionMaker = data;
    } else {
      const { data } = await supabase
        .from("brand_decision_makers")
        .select("*")
        .eq("brand_id", brandId)
        .eq("is_primary", true)
        .single();
      decisionMaker = data;
    }

    // Fallback to brand's decision_maker fields if no decision_makers record
    if (!decisionMaker) {
      decisionMaker = {
        name: brand.decision_maker_name,
        title: brand.decision_maker_title,
        email: brand.decision_maker_email
      };
    }

    // Fetch user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    // Fetch millie profile for more context
    const { data: millieProfile } = await supabase
      .from("millie_profiles")
      .select("niche, specialties, content_style, rate_floor, rate_ceiling")
      .eq("user_id", user.id)
      .single();

    // Build context for AI
    const brandContext = {
      name: brand.name,
      website: brand.website,
      category: brand.category,
      products: brand.products,
      description: enrichment?.description,
      industry: enrichment?.industry,
      country: enrichment?.country,
      hasSocialPresence: {
        instagram: !!enrichment?.social_instagram,
        tiktok: !!enrichment?.social_tiktok,
        youtube: !!enrichment?.social_youtube,
        twitter: !!enrichment?.social_twitter
      }
    };

    const creatorContext = {
      name: profile?.full_name || "Creator",
      niche: millieProfile?.niche || profile?.categories?.[0] || "content creation",
      specialties: millieProfile?.specialties || [],
      contentStyle: millieProfile?.content_style,
      contentTypes: (brand.campaigns as any).content_types || [],
      instagram: profile?.social_instagram,
      tiktok: profile?.social_tiktok,
      youtube: profile?.social_youtube
    };

    const decisionMakerContext = {
      firstName: decisionMaker?.name?.split(" ")[0] || "there",
      fullName: decisionMaker?.name,
      title: decisionMaker?.title
    };

    // Build AI prompt
    const systemPrompt = `You are an expert UGC creator pitch writer. Your job is to write highly personalized, compelling cold outreach emails that get responses from brand decision makers.

Key principles:
- Be concise but impactful (under 150 words for body)
- Lead with value, not asks
- Reference specific brand details to show research
- Create a relevant content idea tailored to their brand
- Sound authentic and human, not salesy
- End with a soft call-to-action

EMAIL FORMATTING RULES - MUST FOLLOW EXACTLY:
- The greeting (e.g., "Hi Jake,") MUST be on its own line, followed by a blank line (\\n\\n)
- Structure the email in EXACTLY 3 SHORT paragraphs:
  - Paragraph 1 (2-3 sentences MAX): Introduction and personalized hook about the brand
  - Paragraph 2 (2-3 sentences MAX): Your experience, content style, and value proposition
  - Paragraph 3 (2-3 sentences MAX): Specific content idea and call-to-action
- EACH PARAGRAPH MUST be separated by a blank line (\\n\\n)
- The sign-off MUST be on its own line after a blank line
- Use DOUBLE NEWLINES (\\n\\n) between EVERY section
- TOTAL email body should be 6-9 sentences maximum
- If you write more than 3 sentences without a \\n\\n break, you have FAILED

OUTPUT EXAMPLE (follow this EXACT structure):
"Hi Jake,\\n\\nI've been impressed with [Brand]'s approach to [area]. Your recent campaign really stood out.\\n\\nI'm [name], a [niche] creator specializing in [content type]. I've worked with [X] brands delivering [result].\\n\\nI'd love to create [specific idea] for [Brand]. Check out my work: [portfolio]. Open to a quick chat?\\n\\nBest,\\nCreatorName"

Tone: ${templateStyle === "casual" ? "friendly and conversational" : templateStyle === "creative" ? "creative and memorable" : "professional yet warm"}

CRITICAL RULES (MUST FOLLOW):
- NEVER use placeholder text like "[insert X here]", "{{your specific example}}", "[add details]", or any text in brackets that requires the user to fill in
- NEVER use phrases like "insert language here", "add your content", "customize this section", or similar instructions
- Every single word must be final and ready to send immediately - no editing required
- If you don't have specific information about the creator (e.g., their niche, past work), write something generic but professional
- The email must be complete and sendable as-is without any human editing whatsoever
- Do NOT use any square brackets [] except for proper markdown formatting`;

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
- The portfolio line should END its paragraph, then start a NEW paragraph for the call-to-action`;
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

IMPORTANT: Use these strengths to make the pitch more compelling. Don't list them - weave them naturally into the narrative.`;
    }

    const userPrompt = `Write a personalized cold outreach email for this brand collaboration opportunity:

BRAND DETAILS:
- Name: ${brandContext.name}
- Industry: ${brandContext.industry || brandContext.category}
- Description: ${brandContext.description || "N/A"}
- Products: ${brandContext.products || "N/A"}
- Country: ${brandContext.country || "N/A"}
- Has Instagram: ${brandContext.hasSocialPresence.instagram ? "Yes" : "No"}
- Has TikTok: ${brandContext.hasSocialPresence.tiktok ? "Yes" : "No"}

DECISION MAKER:
- Name: ${decisionMakerContext.fullName || "Unknown"}
- Title: ${decisionMakerContext.title || "Unknown"}

CREATOR (me):
- Name: ${creatorContext.name}
- Niche: ${creatorContext.niche}
- Content Types: ${creatorContext.contentTypes.join(", ") || "UGC content"}
- Specialties: ${creatorContext.specialties.join(", ") || "authentic content creation"}
${portfolioSection}
${strengthsSection}

Generate a JSON response with exactly these fields:
{
  "subject": "compelling email subject line (under 60 chars)",
  "body": "email body text with proper formatting"
}

Important:
- Address ${decisionMakerContext.firstName} by first name
- Reference something specific about ${brandContext.name} (their industry, products, or social presence)
- Propose a specific content idea relevant to their brand
- Keep it personal and authentic
${portfolioUrl ? '- Include the portfolio link naturally near the end of the email' : '- Do NOT mention or reference any portfolio, portfolio link, or "view my work" in the email'}
- Sign off with ${creatorContext.name}
- CRITICAL: Write a complete email that is ready to send. Do NOT include any placeholder text, instructions like "[insert here]", or brackets that require human input. Every word must be final.`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI API not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Generating personalized pitch for brand:", brand.name);

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "openai/gpt-5",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add more credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: "Failed to generate personalized pitch" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content;

    if (!content) {
      return new Response(
        JSON.stringify({ error: "No content generated" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse JSON from AI response
    let pitchContent;
    try {
      // Extract JSON from response (might be wrapped in markdown code blocks)
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        pitchContent = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No JSON found in response");
      }
    } catch (parseError) {
      console.error("Error parsing AI response:", parseError, content);
      // Fallback: treat entire content as body
      pitchContent = {
        subject: `Collaboration Opportunity with ${brand.name}`,
        body: content
      };
    }

    // STEP 1: Clean up ALL AI-generated portfolio URLs FIRST - we'll insert the real one later
    let rawBody = pitchContent.body || '';
    console.log('[generate-personalized-pitch] Original body before cleanup:', rawBody.substring(0, 500));
    
    if (!portfolioUrl) {
      // Strip any orphaned portfolio references when portfolio is disabled
      rawBody = rawBody.replace(/(?:You can |)?(?:view|check out|see|explore) my (?:portfolio|work)(?:\s+here)?[:\s]*(?:\n|$)?/gi, '');
      rawBody = rawBody.replace(/(?:Here'?s|Here is) (?:a link to )?my (?:portfolio|work)[:\s]*(?:\n|$)?/gi, '');
      rawBody = rawBody.replace(/(?:Take a look at|Feel free to (?:check out|view|browse)) my (?:portfolio|work)[:\s]*(?:\n|$)?/gi, '');
      rawBody = rawBody.replace(/\bportfolio\b[:\s]*(?=\n|$)/gi, '');
      // Clean up resulting double blank lines
      rawBody = rawBody.replace(/\n{3,}/g, '\n\n');
      console.log('[generate-personalized-pitch] Stripped orphaned portfolio references (portfolio disabled)');
    } else {
      // AGGRESSIVELY remove ALL AI-generated URLs before we insert the real one
      // Pattern 1: Any pittch.ai URL (complete or partial, with or without trailing content)
      rawBody = rawBody.replace(/https?:\/\/(?:www\.)?pittch\.ai[^\s.,!?\n]*/gi, '');
      // Pattern 2: Broken "https://pittch." or "https://pittch" fragments
      rawBody = rawBody.replace(/https?:\/\/(?:www\.)?pittch[^\s.,!?\n]*/gi, '');
      // Pattern 3: Orphaned "pittch.ai" fragments without protocol  
      rawBody = rawBody.replace(/\b(?:www\.)?pittch\.ai[^\s.,!?\n]*/gi, '');
      // Pattern 4: "ai/portfolio/..." orphaned fragments
      rawBody = rawBody.replace(/\bai\/portfolio\/[^\s.,!?\n]*/gi, '');
      // Pattern 5: Just "pittch." orphaned
      rawBody = rawBody.replace(/\bpittch\.\s/gi, ' ');
      
      // Replace placeholders with actual URL
      rawBody = rawBody.replace(/\[PORTFOLIO\]/gi, portfolioUrl);
      rawBody = rawBody.replace(/\[portfolio\s*link\]/gi, portfolioUrl);
      rawBody = rawBody.replace(/\[your\s*portfolio\]/gi, portfolioUrl);
      
      // Remove duplicate "Check out my work" phrases (keep only the first one with the URL)
      // First, count occurrences of portfolio URL
      const urlCount = (rawBody.match(new RegExp(portfolioUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      console.log('[generate-personalized-pitch] Portfolio URL count after cleanup:', urlCount);
      
      // Clean up orphaned "Check out my work" phrases with no URL after them
      rawBody = rawBody.replace(/Check out my work(?:\s+here)?:\s*(?=[.!?\n]|$)/gi, '');
      rawBody = rawBody.replace(/Check out my work(?:\s+here)?:\s+(?=[A-Z])/gi, ''); // Followed by sentence
      rawBody = rawBody.replace(/Check out my work(?:\s+here)?:\s+(?=Would|I'd|Let|Can)/gi, ''); // Followed by CTA words
      
      // If portfolio URL appears more than once, remove duplicates (keep first)
      if (urlCount > 1) {
        const escapedUrl = portfolioUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let firstFound = false;
        rawBody = rawBody.replace(new RegExp(`(Check out my work(?:\\s+here)?:\\s*)?${escapedUrl}`, 'gi'), (match) => {
          if (!firstFound) {
            firstFound = true;
            return match;
          }
          console.log('[generate-personalized-pitch] Removing duplicate portfolio URL');
          return '';
        });
      }
    }
    
    // Clean up double spaces and orphaned punctuation
    rawBody = rawBody.replace(/\s{2,}/g, ' ');
    rawBody = rawBody.replace(/\s+\./g, '.');
    rawBody = rawBody.replace(/\s+,/g, ',');
    rawBody = rawBody.trim();
    
    console.log('[generate-personalized-pitch] After URL cleanup:', rawBody.substring(0, 500));
    pitchContent.body = rawBody;

    // STEP 2: Normalize email formatting to ensure proper paragraph structure
    const normalizeEmailFormatting = (text: string): string => {
      let result = text.trim();
      
      // PROTECT URLs from sentence splitting by replacing with placeholders
      const urls: string[] = [];
      result = result.replace(/https?:\/\/[^\s)]+/g, (match) => {
        urls.push(match);
        return `__URL_${urls.length - 1}__`;
      });
      
      // Force sign-off onto its own line FIRST (before greeting processing)
      // This handles "sentence. Best, Name" -> "sentence.\n\nBest,\nName"
      result = result.replace(
        /([.!?])\s*(Best|Thanks|Cheers|Regards|Warm regards|Best regards|All the best|Looking forward),?\s*([A-Z][a-zA-Z\s]+)$/gim,
        (match, punct, signoff, name) => {
          return `${punct}\n\n${signoff},\n${name.trim()}`;
        }
      );
      
      // Force greeting onto its own line
      result = result.replace(
        /^((?:Hi|Hey|Hello|Dear)\s+[^,]+,)\s*(?!\n\n)(.+)/is,
        (match, greeting, rest) => {
          if (rest.trim().startsWith('\n')) return match;
          return `${greeting.trim()}\n\n${rest.trim()}`;
        }
      );
      
      // Extract and process body content between greeting and sign-off
      const greetingMatch = result.match(/^((?:Hi|Hey|Hello|Dear)\s+[^,]+,)\s*\n\n/i);
      const signoffMatch = result.match(/\n\n((?:Best|Thanks|Cheers|Regards|Warm|Looking|All the best)[,\s][\s\S]*)$/i);
      
      if (greetingMatch && signoffMatch) {
        const greeting = greetingMatch[1];
        const signoff = signoffMatch[1];
        const greetingEnd = greetingMatch[0].length;
        const signoffStart = result.length - signoffMatch[0].length;
        const body = result.slice(greetingEnd, signoffStart).trim();
        
        // Check if body already has sufficient paragraph breaks
        const existingParas = body.split(/\n\n+/).filter(p => p.trim());
        
        if (existingParas.length >= 2) {
          result = `${greeting}\n\n${existingParas.join('\n\n')}\n\n${signoff}`;
        } else {
          // Split body into paragraphs by sentences
          const sentences = body.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(s => s.trim()).filter(s => s) || [body];
          
          if (sentences.length >= 3) {
            const third = Math.ceil(sentences.length / 3);
            const para1 = sentences.slice(0, third).join(' ').trim();
            const para2 = sentences.slice(third, third * 2).join(' ').trim();
            const para3 = sentences.slice(third * 2).join(' ').trim();
            result = `${greeting}\n\n${para1}\n\n${para2}\n\n${para3}\n\n${signoff}`;
          } else if (sentences.length === 2) {
            result = `${greeting}\n\n${sentences[0].trim()}\n\n${sentences[1].trim()}\n\n${signoff}`;
          } else {
            result = `${greeting}\n\n${body}\n\n${signoff}`;
          }
        }
      } else if (greetingMatch) {
        // Has greeting but no detected sign-off - still split body
        const greeting = greetingMatch[1];
        let body = result.slice(greetingMatch[0].length).trim();
        
        const existingParas = body.split(/\n\n+/).filter(p => p.trim());
        if (existingParas.length < 2) {
          const sentences = body.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(s => s.trim()).filter(s => s) || [body];
          if (sentences.length >= 3) {
            const third = Math.ceil(sentences.length / 3);
            body = `${sentences.slice(0, third).join(' ').trim()}\n\n${sentences.slice(third, third * 2).join(' ').trim()}\n\n${sentences.slice(third * 2).join(' ').trim()}`;
          } else if (sentences.length === 2) {
            body = `${sentences[0].trim()}\n\n${sentences[1].trim()}`;
          }
        } else {
          body = existingParas.join('\n\n');
        }
        result = `${greeting}\n\n${body}`;
      }
      
      // Final cleanup
      result = result.replace(/\n{3,}/g, '\n\n').trim();
      
      // RESTORE URLs from placeholders
      urls.forEach((url, i) => {
        result = result.replace(`__URL_${i}__`, url);
      });
      
      return result;
    };

    // Apply formatting normalization
    pitchContent.body = normalizeEmailFormatting(pitchContent.body);

    // STEP 3: Ensure portfolio URL is properly placed (after formatting normalization)
    if (portfolioUrl) {
      // Check if portfolio URL is already in the email (from placeholder replacement)
      if (!pitchContent.body.includes(portfolioUrl)) {
        console.log('[generate-personalized-pitch] Portfolio URL missing, inserting before sign-off');
        
        // Find the sign-off block and insert BEFORE it
        const signoffRegex = /\n\n((?:Best|Thanks|Cheers|Regards|Warm|Looking|All the best)[,\s])/i;
        const signoffMatch = pitchContent.body.match(signoffRegex);
        
        if (signoffMatch && signoffMatch.index !== undefined) {
          pitchContent.body = 
            pitchContent.body.slice(0, signoffMatch.index) + 
            `\n\nCheck out my work here: ${portfolioUrl}` + 
            pitchContent.body.slice(signoffMatch.index);
        } else {
          // Try to find inline sign-off (e.g., "Best, Name" at end without proper line breaks)
          const inlineSignoff = pitchContent.body.match(/(Best|Thanks|Cheers|Regards),?\s*\n?\s*([A-Z][a-zA-Z\s]+)$/i);
          if (inlineSignoff && inlineSignoff.index !== undefined) {
            pitchContent.body = 
              pitchContent.body.slice(0, inlineSignoff.index) + 
              `\n\nCheck out my work here: ${portfolioUrl}\n\n${inlineSignoff[0].trim()}`;
          } else {
            // Fallback: append to end
            pitchContent.body += `\n\nCheck out my work here: ${portfolioUrl}`;
          }
        }
      } else {
        // Portfolio URL exists - ensure there's a paragraph break after it
        const escapedUrl = portfolioUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        pitchContent.body = pitchContent.body.replace(
          new RegExp(`(${escapedUrl})\\s+(?!\\n)([A-Z])`, 'g'),
          '$1\n\n$2'
        );
      }
      
      // Remove trailing punctuation from portfolio URL
      const escapedUrlFinal = portfolioUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      pitchContent.body = pitchContent.body.replace(
        new RegExp(`(${escapedUrlFinal})[.,!?:;]+(?=\\s|\\n|$)`, 'gi'),
        '$1'
      );
      
      // Final cleanup - remove extra newlines
      pitchContent.body = pitchContent.body.replace(/\n{3,}/g, '\n\n').trim();
    }
    
    // CRITICAL: Strip any metric merge tags that may have been used despite no data
    // generate-personalized-pitch doesn't pass metrics, so ALL metric tags should be stripped
    const stripAllMetricTags = (text: string): string => {
      let result = text;
      const metricTags = ['{{total_views}}', '{{avg_engagement}}', '{{brands_worked_with}}', '{{content_pieces}}'];
      
      for (const tag of metricTags) {
        const escapedTag = tag.replace(/[{}]/g, '\\$&');
        // Pattern 1: "an average engagement rate of {{tag}}" -> "strong engagement"
        result = result.replace(new RegExp(`an?\\s+average\\s+engagement\\s+rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
        // Pattern 2: "engagement rate of {{tag}}" -> "strong engagement"
        result = result.replace(new RegExp(`engagement\\s+rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
        // Pattern 3: "rate of {{tag}}" -> "strong engagement"
        result = result.replace(new RegExp(`rate\\s+of\\s*${escapedTag}%?`, 'gi'), 'strong engagement');
        // Pattern 4: "achieves {{tag}}" -> "achieves strong engagement"
        result = result.replace(new RegExp(`achieves\\s+${escapedTag}%?`, 'gi'), 'achieves strong engagement');
        // Pattern 5: standalone tag
        result = result.replace(new RegExp(`${escapedTag}%?`, 'gi'), '');
      }
      
      // Clean up orphaned patterns
      result = result.replace(/,\s*,/g, ',');
      result = result.replace(/[^\S\n\r]{2,}/g, ' ');
      result = result.replace(/\s+\./g, '.');
      result = result.replace(/\s+,/g, ',');
      
      return result.trim();
    };
    
    pitchContent.body = stripAllMetricTags(pitchContent.body);

    console.log("Successfully generated personalized pitch");

    // Credits already reserved atomically in checkAICredits

    return new Response(
      JSON.stringify({
        subject: pitchContent.subject,
        body: pitchContent.body,
        brandName: brand.name,
        decisionMaker: decisionMakerContext.firstName
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in generate-personalized-pitch:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
