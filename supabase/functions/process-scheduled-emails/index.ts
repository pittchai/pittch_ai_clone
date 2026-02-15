import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { Resend } from "https://esm.sh/resend@4.0.0";
import { getGmailTokens, sendViaGmail, generateRfcMessageId } from '../_shared/gmail-sender.ts';
import { generateUnsubscribeFooter, generateUnsubscribeLink, isEmailUnsubscribed } from '../_shared/unsubscribe-utils.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[PROCESS-SCHEDULED-EMAILS] ${step}${detailsStr}`);
};


serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Verify cron secret for scheduled invocations (fail-closed: reject if secret not configured)
  const cronSecret = req.headers.get('x-cron-secret');
  const expectedSecret = Deno.env.get('CRON_SECRET');
  
  if (!expectedSecret || !cronSecret || cronSecret !== expectedSecret) {
    logStep("Unauthorized request - invalid or missing cron secret");
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

  try {
    logStep("Function started - checking for due emails");

    // Find all email sequences that are due to be sent
    const now = new Date().toISOString();
    const { data: dueEmails, error: fetchError } = await supabaseClient
      .from('email_sequences')
      .select(`
        *,
        brands (
          name,
          decision_maker_name,
          decision_maker_email,
          decision_maker_title,
          category
        ),
        campaigns (
          user_id,
          name
        )
      `)
      .lte('scheduled_at', now)
      .is('sent_at', null);

    if (fetchError) throw fetchError;

    logStep("Found due emails", { count: dueEmails?.length || 0 });

    if (!dueEmails || dueEmails.length === 0) {
      return new Response(JSON.stringify({ 
        message: "No emails due for sending",
        processed: 0 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    let sent = 0;
    let failed = 0;
    let deferred = 0;

    // Group emails by user to check limits per user
    const emailsByUser: Record<string, typeof dueEmails> = {};
    for (const email of dueEmails) {
      const userId = email.campaigns?.user_id;
      if (userId) {
        if (!emailsByUser[userId]) {
          emailsByUser[userId] = [];
        }
        emailsByUser[userId].push(email);
      }
    }

    // Process emails user by user
    for (const [userId, userEmails] of Object.entries(emailsByUser)) {
      // Fetch user subscription (only to verify they have active access)
      const { data: subscription } = await supabaseClient
        .from('subscriptions')
        .select('plan, is_trial, access_status')
        .eq('user_id', userId)
        .single();

      if (!subscription) {
        logStep("No subscription found for user", { userId });
        failed += userEmails.length;
        continue;
      }

      // Check if user has active access (paid or trial)
      const hasAccess = subscription.plan !== 'free' || subscription.is_trial;
      if (!hasAccess) {
        logStep("User does not have active access", { userId, plan: subscription.plan });
        failed += userEmails.length;
        continue;
      }

      let userSent = 0;

      for (const email of userEmails) {
        // No longer checking daily/monthly limits - scheduled emails are for already unlocked brands

        try {
          const brand = email.brands;
          if (!brand?.decision_maker_email) {
            logStep("Skipping email - no decision maker email", { emailId: email.id });
            failed++;
            continue;
          }

          // Check if recipient has unsubscribed
          const isUnsubscribed = await isEmailUnsubscribed(supabaseClient, brand.decision_maker_email, userId);
          if (isUnsubscribed) {
            logStep("Skipping email - recipient unsubscribed", { emailId: email.id, email: brand.decision_maker_email });
            failed++;
            continue;
          }

          // Get user profile for sender info
          const { data: profile } = await supabaseClient
            .from('profiles')
            .select('full_name')
            .eq('id', userId)
            .single();

          // Get user email for reply-to
          const { data: { user: campaignUser } } = await supabaseClient.auth.admin.getUserById(userId);

          // Get pitch document for PDF attachment (use URL-based approach to avoid memory limits)
          const { data: pitchDoc } = await supabaseClient
            .from('pitch_documents')
            .select('pdf_url, custom_pdf_url, use_custom_pdf')
            .eq('campaign_id', email.campaign_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const pdfUrl = pitchDoc?.use_custom_pdf && pitchDoc?.custom_pdf_url 
            ? pitchDoc.custom_pdf_url 
            : pitchDoc?.pdf_url;

          // Replace merge tags
          let body = email.body;
          let subject = email.subject;
          
          const replacements: Record<string, string> = {
            '{{brand_name}}': brand.name || '',
            '{{decision_maker}}': brand.decision_maker_name || 'there',
            '{{decision_maker_title}}': brand.decision_maker_title || '',
            '{{your_name}}': profile?.full_name || '',
            '{{category}}': brand.category || '',
          };

          Object.entries(replacements).forEach(([tag, value]) => {
            body = body.replace(new RegExp(tag, 'g'), value);
            subject = subject.replace(new RegExp(tag, 'g'), value);
          });

          // Add tracking pixel and wrap links for click tracking
          const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
          const trackingPixel = `<img src="${supabaseUrl}/functions/v1/track-email-open?id=${email.id}" width="1" height="1" style="display:none" />`;
          
          // Convert body to HTML
          let htmlBody = body.replace(/\n/g, '<br>');
          
          // Wrap all links with click tracking
          const linkRegex = /href=["']([^"']+)["']/g;
          htmlBody = htmlBody.replace(linkRegex, (_match: string, url: string) => {
            const trackingUrl = `${supabaseUrl}/functions/v1/track-email-click?id=${email.id}&url=${encodeURIComponent(url)}`;
            return `href="${trackingUrl}"`;
          });
          
          // Also track plain text URLs
          const plainUrlRegex = /(https?:\/\/[^\s<>"']+)/g;
          htmlBody = htmlBody.replace(plainUrlRegex, (url: string) => {
            // Skip if already wrapped in href
            if (htmlBody.includes(`href="${url}"`)) return url;
            const trackingUrl = `${supabaseUrl}/functions/v1/track-email-click?id=${email.id}&url=${encodeURIComponent(url)}`;
            return `<a href="${trackingUrl}">${url}</a>`;
          });
          
          // Add unsubscribe footer and generate link for header
          const unsubscribeLink = await generateUnsubscribeLink(
            brand.decision_maker_email,
            userId,
            email.campaign_id
          );
          const unsubscribeFooter = await generateUnsubscribeFooter(
            brand.decision_maker_email,
            userId,
            email.campaign_id
          );
          
          htmlBody = htmlBody + unsubscribeFooter + trackingPixel;

          // Check if user has Gmail connected - REQUIRED for sending emails
          const gmailTokens = await getGmailTokens(supabaseClient, userId);
          
          if (!gmailTokens) {
            logStep("Skipping email - Gmail not connected for user", { emailId: email.id, userId });
            failed++;
            continue;
          }
          
          // Generate RFC Message-ID for reply tracking
          const rfcMessageId = generateRfcMessageId();
          
          // Send via Gmail API
          const gmailResult = await sendViaGmail(
            gmailTokens.access_token,
            gmailTokens.email_address,
            {
              to: brand.decision_maker_email,
              subject: subject,
              html: htmlBody,
              campaignId: email.campaign_id,
              brandId: email.brand_id,
              rfcMessageId: rfcMessageId,
              unsubscribeUrl: unsubscribeLink,
            }
          );
          
          if (!gmailResult.success) {
            logStep("Gmail send failed", { emailId: email.id, error: gmailResult.error });
            failed++;
            continue;
          }
          
          logStep("Email sent via Gmail", { emailId: email.id, to: brand.decision_maker_email });

          // Update the email record with Gmail IDs
          await supabaseClient
            .from('email_sequences')
            .update({ 
              sent_at: new Date().toISOString(),
              gmail_message_id: gmailResult.messageId,
              gmail_thread_id: gmailResult.threadId,
              rfc_message_id: rfcMessageId,
              reply_status: 'sent',
            })
            .eq('id', email.id);

          logStep("Email record updated with Gmail IDs", { emailId: email.id });

          userSent++;
          sent++;
        } catch (sendError) {
          logStep("Failed to send email", { emailId: email.id, error: sendError });
          failed++;
        }
      }
      
      logStep("User emails processed", { userId, emailsSent: userSent });
    }

    logStep("Processing complete", { sent, failed, deferred });

    return new Response(JSON.stringify({ 
      message: "Processing complete",
      sent,
      failed,
      deferred
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});