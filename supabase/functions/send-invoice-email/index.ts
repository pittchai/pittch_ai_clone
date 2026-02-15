import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { Resend } from 'https://esm.sh/resend@4.0.0';
import { getGmailTokens, sendViaGmail } from '../_shared/gmail-sender.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper to check if daily reset is needed
const checkAndResetDailyUsage = async (
  supabase: any, 
  userId: string, 
  subscription: any
): Promise<{ emailsDailyUsed: number; emailsDailyLimit: number }> => {
  const now = new Date();
  const resetAt = subscription.emails_daily_reset_at ? new Date(subscription.emails_daily_reset_at) : null;
  
  // Check if reset is needed (different day in UTC)
  const needsReset = !resetAt || 
    resetAt.toISOString().slice(0, 10) !== now.toISOString().slice(0, 10);
  
  if (needsReset) {
    // Reset daily counter
    await supabase
      .from('subscriptions')
      .update({ 
        emails_daily_used: 0,
        emails_daily_reset_at: now.toISOString()
      })
      .eq('user_id', userId);
    
    console.log(`[SEND-INVOICE-EMAIL] Daily usage reset for user ${userId}`);
    return { 
      emailsDailyUsed: 0, 
      emailsDailyLimit: subscription.emails_daily_limit || 50
    };
  }
  
  return { 
    emailsDailyUsed: subscription.emails_daily_used || 0, 
    emailsDailyLimit: subscription.emails_daily_limit || 50
  };
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY not configured');
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Verify user token
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !userData.user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = userData.user.id;

    // Check subscription limits before sending
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (subError) {
      console.error('Subscription fetch error:', subError);
      throw new Error('Could not verify subscription');
    }

    // Monthly limits
    const emailsLimit = subscription?.emails_limit || 0;
    const emailsUsed = subscription?.emails_used || 0;
    const remainingMonthly = emailsLimit - emailsUsed;

    // Daily limits with smart reset
    const { emailsDailyUsed, emailsDailyLimit } = await checkAndResetDailyUsage(
      supabase, 
      userId, 
      subscription
    );
    const remainingDaily = emailsDailyLimit - emailsDailyUsed;

    console.log(`[SEND-INVOICE-EMAIL] Limits - Monthly: ${emailsUsed}/${emailsLimit}, Daily: ${emailsDailyUsed}/${emailsDailyLimit}`);

    // Check daily limit first
    if (remainingDaily <= 0) {
      return new Response(
        JSON.stringify({ 
          error: 'Daily email limit reached', 
          code: 'DAILY_LIMIT_REACHED',
          message: `You've reached your daily email limit (${emailsDailyLimit}/day). Try again tomorrow.`
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check monthly limit
    if (remainingMonthly <= 0) {
      return new Response(
        JSON.stringify({ 
          error: 'Monthly email limit reached', 
          code: 'MONTHLY_LIMIT_REACHED',
          message: `You've used all ${emailsLimit} emails this month. Upgrade your plan for more.`
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { invoiceId, toEmail, toName, subject, body, fromName, replyTo, pdfBase64, invoiceNumber } = await req.json();
    
    console.log(`Sending invoice email to ${toEmail} for invoice ${invoiceId}`);
    console.log(`From: ${fromName}, Reply-To: ${replyTo}`);

    const resend = new Resend(RESEND_API_KEY);

    // Format body with line breaks for HTML
    const htmlBody = body.split('\n').map((line: string) => `<p>${line || '&nbsp;'}</p>`).join('');

    // Build email options
    const emailOptions: any = {
      from: `${fromName} <hello@pittch.ai>`,
      to: [toEmail],
      replyTo: replyTo,
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          ${htmlBody}
        </div>
      `,
    };

    // Attach PDF if provided
    if (pdfBase64) {
      emailOptions.attachments = [
        {
          filename: `${invoiceNumber || 'invoice'}.pdf`,
          content: pdfBase64,
        }
      ];
      console.log('PDF attachment added');
    }

    // Check if user has Gmail connected - REQUIRED for sending emails
    const gmailTokens = await getGmailTokens(supabase, userId);
    
    if (!gmailTokens) {
      return new Response(
        JSON.stringify({ 
          error: 'Gmail not connected', 
          code: 'GMAIL_REQUIRED',
          message: 'Please connect your Gmail account in Settings to send emails.' 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Send via Gmail API
    const gmailResult = await sendViaGmail(
      gmailTokens.access_token,
      gmailTokens.email_address,
      {
        to: toEmail,
        subject: subject,
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">${htmlBody}</div>`,
        attachments: pdfBase64 ? [{ filename: `${invoiceNumber || 'invoice'}.pdf`, content: pdfBase64 }] : undefined,
      }
    );
    
    if (!gmailResult.success) {
      throw new Error(`Gmail send failed: ${gmailResult.error}`);
    }
    
    const emailResult = { id: gmailResult.messageId };
    console.log('Email sent via Gmail:', gmailResult.messageId);

    // Update invoice status to 'sent' and set sent_at timestamp
    const { error: updateError } = await supabase
      .from('invoices')
      .update({ 
        status: 'sent',
        sent_at: new Date().toISOString()
      })
      .eq('id', invoiceId)
      .eq('user_id', userId);

    if (updateError) {
      console.error('Failed to update invoice status:', updateError);
    }

    // Update subscription usage (both daily and monthly)
    await supabase
      .from('subscriptions')
      .update({ 
        emails_used: emailsUsed + 1,
        emails_daily_used: emailsDailyUsed + 1,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId);

    console.log('Updated subscription usage after invoice email');

    return new Response(
      JSON.stringify({ success: true, emailId: emailResult?.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error sending invoice email:', error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});