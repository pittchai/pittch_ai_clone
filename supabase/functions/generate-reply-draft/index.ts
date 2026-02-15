import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  console.log(`[GENERATE-REPLY-DRAFT] ${step}`, details ? JSON.stringify(details) : '');
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!lovableApiKey) {
      return new Response(JSON.stringify({ error: "AI service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user from token
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { emailSequenceId, tone = "professional" } = await req.json();
    logStep("Request received", { emailSequenceId, tone, userId: user.id });

    if (!emailSequenceId) {
      return new Response(JSON.stringify({ error: "Missing emailSequenceId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check AI credits (credits are reserved atomically in this call)
    const { checkAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining, code: "CREDITS_EXHAUSTED" }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get email sequence with brand info
    const { data: sequence, error: seqError } = await supabase
      .from("email_sequences")
      .select("id, subject, body, campaign_id, brand_id")
      .eq("id", emailSequenceId)
      .single();

    if (seqError || !sequence) {
      return new Response(JSON.stringify({ error: "Email not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify ownership
    const { data: campaign } = await supabase
      .from("campaigns")
      .select("user_id, name")
      .eq("id", sequence.campaign_id)
      .single();

    if (!campaign || campaign.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get brand and replies
    const { data: brand } = await supabase
      .from("brands")
      .select("name, decision_maker_name")
      .eq("id", sequence.brand_id)
      .single();

    const { data: replies } = await supabase
      .from("email_replies")
      .select("snippet, classification, received_at")
      .eq("email_sequence_id", emailSequenceId)
      .order("received_at", { ascending: false })
      .limit(3);

    // Get user profile for personalization
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single();

    // Build context for AI
    const latestReply = replies?.[0];
    const conversationContext = `
Original email subject: ${sequence.subject}
Original email: ${sequence.body.substring(0, 500)}...

Brand: ${brand?.name || 'Unknown'}
Contact: ${brand?.decision_maker_name || 'the contact'}

${latestReply ? `Latest reply from brand (${latestReply.classification || 'unclassified'}):
"${latestReply.snippet}"` : 'No replies yet.'}

Sender name: ${profile?.full_name || 'Creator'}
`;

    const toneInstructions: Record<string, string> = {
      professional: "Use a professional, business-appropriate tone. Be clear and direct.",
      friendly: "Use a warm, friendly tone while remaining professional. Be personable and approachable.",
      enthusiastic: "Show genuine excitement and enthusiasm. Be energetic but not over the top.",
      concise: "Be extremely brief and to the point. Get straight to the key message.",
    };

    const systemPrompt = `You are an expert email writer helping content creators respond to brand partnership inquiries. Generate a follow-up reply email.

${toneInstructions[tone] || toneInstructions.professional}

Guidelines:
- Keep it concise (2-3 short paragraphs max)
- Reference the previous conversation naturally
- If they showed interest, move toward next steps (call, rates, etc.)
- If they had questions, answer them helpfully
- End with a clear call to action
- Don't use generic phrases like "I hope this email finds you well"
- Be authentic and personable
- Don't include subject line, just the body`;

    logStep("Calling AI for draft generation");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Generate a reply email for this conversation:\n\n${conversationContext}` }
        ],
        max_tokens: 500,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, try again later" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await aiResponse.text();
      logStep("AI error", { status: aiResponse.status, error: errorText });
      return new Response(JSON.stringify({ error: "Failed to generate draft" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const draft = aiData.choices?.[0]?.message?.content || "";

    if (!draft) {
      return new Response(JSON.stringify({ error: "No draft generated" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Credits already reserved atomically in checkAICredits

    logStep("Draft generated successfully");

    return new Response(JSON.stringify({ draft, tone }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    logStep("Error", { error: error instanceof Error ? error.message : "Unknown error" });
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
