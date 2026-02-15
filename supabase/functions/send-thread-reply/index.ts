import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getGmailTokens } from "../_shared/gmail-sender.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  console.log(`[SEND-THREAD-REPLY] ${step}`, details ? JSON.stringify(details) : '');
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
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from token
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { emailSequenceId, body, subject } = await req.json();
    logStep("Request received", { emailSequenceId, userId: user.id });

    if (!emailSequenceId || !body) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get the original email sequence
    const { data: sequence, error: seqError } = await supabase
      .from("email_sequences")
      .select("id, campaign_id, brand_id, subject, gmail_thread_id, rfc_message_id")
      .eq("id", emailSequenceId)
      .single();

    if (seqError || !sequence) {
      logStep("Email sequence not found", { error: seqError });
      return new Response(JSON.stringify({ error: "Email not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify user owns this campaign
    const { data: campaign } = await supabase
      .from("campaigns")
      .select("user_id")
      .eq("id", sequence.campaign_id)
      .single();

    if (!campaign || campaign.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get brand info for recipient
    const { data: brand } = await supabase
      .from("brands")
      .select("decision_maker_email, name")
      .eq("id", sequence.brand_id)
      .single();

    if (!brand?.decision_maker_email) {
      return new Response(JSON.stringify({ error: "Brand contact email not found" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get Gmail tokens
    const gmailTokens = await getGmailTokens(supabase, user.id);
    if (!gmailTokens) {
      return new Response(JSON.stringify({ error: "Gmail not connected", code: "GMAIL_NOT_CONNECTED" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    logStep("Sending reply via Gmail", { to: brand.decision_maker_email });

    // Build reply email with threading headers
    const replySubject = subject || `Re: ${sequence.subject}`;
    const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const rfcMessageId = `<${crypto.randomUUID()}@pittch.ai>`;
    
    let message = '';
    message += `From: ${gmailTokens.email_address}\r\n`;
    message += `To: ${brand.decision_maker_email}\r\n`;
    message += `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(replySubject)))}?=\r\n`;
    message += `Message-ID: ${rfcMessageId}\r\n`;
    
    // Add threading headers if we have the original message info
    if (sequence.rfc_message_id) {
      message += `In-Reply-To: ${sequence.rfc_message_id}\r\n`;
      message += `References: ${sequence.rfc_message_id}\r\n`;
    }
    
    message += `MIME-Version: 1.0\r\n`;
    message += `Content-Type: text/html; charset=UTF-8\r\n`;
    message += `Content-Transfer-Encoding: base64\r\n\r\n`;
    
    // Convert plain text to HTML
    const htmlBody = body.replace(/\n/g, '<br>');
    message += btoa(unescape(encodeURIComponent(htmlBody)));

    // Base64url encode
    const encodedMessage = btoa(message)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    // Send via Gmail with thread ID if available
    const gmailPayload: Record<string, string> = { raw: encodedMessage };
    if (sequence.gmail_thread_id) {
      gmailPayload.threadId = sequence.gmail_thread_id;
    }

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${gmailTokens.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(gmailPayload),
    });

    const result = await response.json();

    if (!response.ok) {
      logStep("Gmail API error", { error: result });
      return new Response(JSON.stringify({ error: result.error?.message || "Failed to send" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    logStep("Reply sent successfully", { messageId: result.id, threadId: result.threadId });

    // Update the email sequence to mark it as having a follow-up sent
    await supabase
      .from("email_sequences")
      .update({ 
        gmail_thread_id: result.threadId || sequence.gmail_thread_id,
        updated_at: new Date().toISOString()
      })
      .eq("id", emailSequenceId);

    return new Response(JSON.stringify({ 
      success: true, 
      messageId: result.id,
      threadId: result.threadId 
    }), {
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
