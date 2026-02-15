import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface GmailTokens {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  email_address: string;
}

// Token encryption helpers
const ENCRYPTION_PREFIX = 'enc:v1:';

function isEncrypted(value: string): boolean {
  return value.startsWith(ENCRYPTION_PREFIX);
}

async function decryptToken(encryptedToken: string): Promise<string> {
  const encryptionKey = Deno.env.get('TOKEN_ENCRYPTION_KEY');
  if (!encryptionKey) {
    console.error('TOKEN_ENCRYPTION_KEY not configured');
    throw new Error('Decryption configuration error');
  }
  
  if (!isEncrypted(encryptedToken)) {
    return encryptedToken;
  }
  
  const encryptedData = encryptedToken.slice(ENCRYPTION_PREFIX.length);
  const [ivBase64, dataBase64] = encryptedData.split(':');
  
  const iv = Uint8Array.from(atob(ivBase64), c => c.charCodeAt(0));
  const data = Uint8Array.from(atob(dataBase64), c => c.charCodeAt(0));
  
  const keyData = new TextEncoder().encode(encryptionKey.slice(0, 32).padEnd(32, '0'));
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    data
  );
  
  return new TextDecoder().decode(decrypted);
}

async function refreshGmailToken(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  refreshToken: string
): Promise<string | null> {
  const clientId = Deno.env.get('GOOGLE_OAUTH_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    console.error('Google OAuth credentials not configured');
    return null;
  }

  try {
    let decryptedRefreshToken = refreshToken;
    if (isEncrypted(refreshToken)) {
      decryptedRefreshToken = await decryptToken(refreshToken);
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: decryptedRefreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const data = await response.json();

    if (data.error) {
      console.error('Token refresh error:', data);
      return null;
    }

    return data.access_token;
  } catch (error) {
    console.error('Error refreshing token:', error);
    return null;
  }
}

// deno-lint-ignore no-explicit-any
async function getGmailTokens(
  supabase: any,
  userId: string
): Promise<GmailTokens | null> {
  const { data, error } = await supabase
    .from('email_providers')
    .select('access_token, refresh_token, expires_at, email_address')
    .eq('user_id', userId)
    .eq('provider', 'gmail')
    .single();

  if (error || !data) {
    return null;
  }

  const tokenData = data as GmailTokens;
  let accessToken = tokenData.access_token;
  const refreshToken = tokenData.refresh_token;
  
  if (isEncrypted(accessToken)) {
    accessToken = await decryptToken(accessToken);
  }

  const expiresAt = new Date(tokenData.expires_at);
  const now = new Date();
  const bufferMs = 5 * 60 * 1000;

  if (expiresAt.getTime() - now.getTime() < bufferMs) {
    console.log('Token expired or expiring soon, refreshing...');
    const newAccessToken = await refreshGmailToken(supabase, userId, refreshToken);
    if (newAccessToken) {
      accessToken = newAccessToken;
    } else {
      return null;
    }
  }

  return {
    access_token: accessToken,
    refresh_token: isEncrypted(refreshToken) ? await decryptToken(refreshToken) : refreshToken,
    expires_at: tokenData.expires_at,
    email_address: tokenData.email_address,
  };
}

function generateRfcMessageId(): string {
  const uuid = crypto.randomUUID();
  return `<${uuid}@pittch.ai>`;
}

function createMimeMessage(
  from: string,
  to: string,
  subject: string,
  html: string,
  customHeaders?: Record<string, string>
): string {
  let message = '';
  message += `From: ${from}\r\n`;
  message += `To: ${to}\r\n`;
  message += `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=\r\n`;
  
  if (customHeaders) {
    for (const [key, value] of Object.entries(customHeaders)) {
      message += `${key}: ${value}\r\n`;
    }
  }
  
  message += `MIME-Version: 1.0\r\n`;
  message += `Content-Type: text/html; charset=UTF-8\r\n`;
  message += `Content-Transfer-Encoding: base64\r\n\r\n`;
  message += btoa(unescape(encodeURIComponent(html)));
  
  return message;
}

async function sendViaGmail(
  accessToken: string,
  fromEmail: string,
  to: string,
  subject: string,
  html: string,
  brandId?: string,
  unsubscribeUrl?: string
): Promise<{ success: boolean; messageId?: string; threadId?: string; rfcMessageId?: string; error?: string }> {
  try {
    const rfcMessageId = generateRfcMessageId();
    
    const customHeaders: Record<string, string> = {
      'Message-ID': rfcMessageId,
    };
    
    if (brandId) {
      customHeaders['X-Pittch-Brand-Id'] = brandId;
    }
    
    if (unsubscribeUrl) {
      customHeaders['List-Unsubscribe'] = `<${unsubscribeUrl}>`;
      customHeaders['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
    }
    
    const mimeMessage = createMimeMessage(fromEmail, to, subject, html, customHeaders);

    const encodedMessage = btoa(mimeMessage)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedMessage }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Gmail API error:', result);
      return { success: false, error: result.error?.message || 'Gmail API error' };
    }

    return { 
      success: true, 
      messageId: result.id,
      threadId: result.threadId,
      rfcMessageId: rfcMessageId
    };
  } catch (error) {
    console.error('Error sending via Gmail:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

function logStep(step: string, details?: Record<string, unknown>) {
  console.log(`[send-direct-pitch] ${step}`, details ? JSON.stringify(details) : '');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Verify user token
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !userData.user) {
      logStep('Auth error', { error: authError });
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = userData.user.id;
    logStep('User authenticated', { userId });

    const { 
      toEmail, 
      toName,
      brandId,
      brandName,
      brandCategory,
      subject, 
      body,
      portfolioUrl
    } = await req.json();
    
    logStep('Request received', { toEmail, brandName, brandCategory, subject: subject?.substring(0, 50) });

    // Validate required fields
    if (!toEmail || !subject || !body) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: toEmail, subject, body' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check Gmail connection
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

    logStep('Gmail tokens retrieved', { email: gmailTokens.email_address });

    // Check subscription
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (subError || !subscription) {
      logStep('Subscription fetch error', { error: subError });
      return new Response(
        JSON.stringify({ error: 'Could not verify subscription' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify active subscription
    if (subscription.access_status !== 'active') {
      logStep('Access denied', { access_status: subscription.access_status });
      return new Response(
        JSON.stringify({ 
          error: 'Active subscription required', 
          code: 'NO_ACTIVE_SUBSCRIPTION',
          message: 'You need an active subscription to send emails.'
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check daily email limit
    const dailyLimit = subscription.emails_daily_limit || 100;
    let emailsDailyUsed = subscription.emails_daily_used || 0;
    let emailsDailyResetAt = subscription.emails_daily_reset_at ? new Date(subscription.emails_daily_reset_at) : null;
    
    const now = new Date();
    if (emailsDailyResetAt && now >= emailsDailyResetAt) {
      logStep('Daily limit reset triggered', { was: emailsDailyUsed, resetAt: emailsDailyResetAt.toISOString() });
      emailsDailyUsed = 0;
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      const { error: resetError } = await supabase
        .from('subscriptions')
        .update({ 
          emails_daily_used: 0,
          emails_daily_reset_at: tomorrow.toISOString()
        })
        .eq('user_id', userId);
      
      if (resetError) {
        logStep('CRITICAL: Failed to reset daily counter', { error: resetError });
      } else {
        logStep('Daily counter reset confirmed', { newResetAt: tomorrow.toISOString() });
      }
      
      // Re-read to confirm persistence
      const { data: verifyReset } = await supabase
        .from('subscriptions')
        .select('emails_daily_used, emails_daily_reset_at')
        .eq('user_id', userId)
        .single();
      
      if (verifyReset) {
        logStep('Verified after reset', { daily_used: verifyReset.emails_daily_used, reset_at: verifyReset.emails_daily_reset_at });
        emailsDailyUsed = verifyReset.emails_daily_used || 0;
      }
      
      emailsDailyResetAt = tomorrow;
    } else if (!emailsDailyResetAt) {
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      await supabase
        .from('subscriptions')
        .update({ emails_daily_reset_at: tomorrow.toISOString() })
        .eq('user_id', userId);
      
      emailsDailyResetAt = tomorrow;
    }
    
    const dailyRemaining = Math.max(0, dailyLimit - emailsDailyUsed);
    logStep('Daily email quota', { used: emailsDailyUsed, limit: dailyLimit, remaining: dailyRemaining });
    
    if (dailyRemaining <= 0) {
      const resetTime = emailsDailyResetAt ? emailsDailyResetAt.toISOString() : 'midnight UTC';
      return new Response(
        JSON.stringify({ 
          error: 'Daily sending limit reached', 
          code: 'DAILY_LIMIT_REACHED',
          message: `You've reached your daily email limit (${dailyLimit}/day). Try again tomorrow!`,
          dailyUsed: emailsDailyUsed,
          dailyLimit,
          resetAt: resetTime
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check monthly email limit
    const monthlyLimit = subscription.emails_limit || 1000;
    const emailsUsed = subscription.emails_used || 0;
    
    if (emailsUsed >= monthlyLimit) {
      return new Response(
        JSON.stringify({ 
          error: 'Monthly email limit reached', 
          code: 'MONTHLY_LIMIT_REACHED',
          message: `You've used all ${monthlyLimit} emails this month. Upgrade your plan for more.`,
          monthlyUsed: emailsUsed,
          monthlyLimit
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch user profile for merge tag resolution
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, categories')
      .eq('id', userId)
      .single();

    logStep('Fetched profile for merge tags', { hasProfile: !!profile, name: profile?.full_name });

    // Fetch lead data for category if not provided in request
    let leadCategory = brandCategory || '';
    if (!leadCategory && brandId) {
      const { data: lead } = await supabase
        .from('lead_pool')
        .select('category')
        .eq('id', brandId)
        .single();
      leadCategory = lead?.category || '';
    }

    logStep('Category resolved', { brandCategory, leadCategory, final: leadCategory || (profile?.categories as string[] | null)?.[0] || 'content creation' });

    // Resolve merge tags helper function
    const resolveMergeTags = (content: string): string => {
      return content
        .replace(/\{\{brand_name\}\}/g, brandName || '')
        .replace(/\{\{decision_maker\}\}/g, toName ? toName.split(' ')[0] : 'there')
        .replace(/\{\{decision_maker_title\}\}/g, '')
        .replace(/\{\{your_name\}\}/g, profile?.full_name || 'Creator')
        .replace(/\{\{creator_name\}\}/g, profile?.full_name || 'Creator')
        .replace(/\{\{category\}\}/g, leadCategory || (profile?.categories as string[] | null)?.[0] || 'content creation');
    };

    // Resolve all merge tags in subject and body
    const resolvedSubject = resolveMergeTags(subject);
    const resolvedBody = resolveMergeTags(body);

    logStep('Merge tags resolved', { 
      originalSubject: subject?.substring(0, 50),
      resolvedSubject: resolvedSubject?.substring(0, 50),
      hadMergeTags: subject !== resolvedSubject || body !== resolvedBody
    });

    // Generate unsubscribe URL
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const unsubscribeToken = btoa(`${toEmail}:${userId}`);
    const unsubscribeUrl = `${supabaseUrl}/functions/v1/handle-unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    
    // Add unsubscribe footer
    const unsubscribeFooter = `
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; text-align: center;">
        <p>
          <a href="${unsubscribeUrl}" style="color: #666; text-decoration: underline;">
            Unsubscribe from future emails
          </a>
        </p>
      </div>
    `;

    // Add portfolio link if provided
    let portfolioSection = '';
    if (portfolioUrl) {
      portfolioSection = `
        <div style="margin-top: 20px; padding: 15px; background-color: #f9f9f9; border-radius: 8px; text-align: center;">
          <p style="margin: 0 0 10px 0; font-size: 14px; color: #333;">
            View my portfolio and past work:
          </p>
          <a href="${portfolioUrl}" style="display: inline-block; padding: 10px 20px; background-color: #ff6b35; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">
            View Portfolio
          </a>
        </div>
      `;
    }
    
    const fullHtml = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          ${resolvedBody}
          ${portfolioSection}
          ${unsubscribeFooter}
        </body>
      </html>
    `;

    // Send email with resolved subject
    const result = await sendViaGmail(
      gmailTokens.access_token,
      gmailTokens.email_address,
      toEmail,
      resolvedSubject,
      fullHtml,
      brandId,
      unsubscribeUrl
    );

    if (!result.success) {
      logStep('Email send failed', { error: result.error });
      return new Response(
        JSON.stringify({ error: result.error || 'Failed to send email' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    logStep('Email sent successfully', { messageId: result.messageId });

    // Update usage counters
    await supabase
      .from('subscriptions')
      .update({
        emails_used: emailsUsed + 1,
        emails_daily_used: emailsDailyUsed + 1,
      })
      .eq('user_id', userId);

    // Record as contacted (no campaign, direct pitch)
    if (brandId && toEmail) {
      // Check if already in contacted_emails
      const { data: existingContact } = await supabase
        .from('contacted_emails')
        .select('id')
        .eq('user_id', userId)
        .eq('email', toEmail)
        .maybeSingle();

      if (!existingContact) {
        await supabase
          .from('contacted_emails')
          .insert({
            user_id: userId,
            email: toEmail,
            brand_name: brandName || 'Unknown',
            contacted_at: new Date().toISOString()
          });
      }
    }

    // Create a deal record for tracking
    if (brandId) {
      const { data: existingDeal } = await supabase
        .from('deals')
        .select('id')
        .eq('user_id', userId)
        .eq('lead_id', brandId)
        .maybeSingle();

      if (!existingDeal) {
        await supabase
          .from('deals')
          .insert({
            user_id: userId,
            lead_id: brandId,
            brand_name: brandName || 'Unknown',
            status: 'contacted',
            last_contacted_at: new Date().toISOString(),
          });
      } else {
        await supabase
          .from('deals')
          .update({
            last_contacted_at: new Date().toISOString(),
            status: 'contacted'
          })
          .eq('id', existingDeal.id);
      }
    }

    // Create email_sequences entry for tracking in Conversations (direct pitch = no campaign)
    if (brandId) {
      const { error: seqError } = await supabase
        .from('email_sequences')
        .insert({
          brand_id: brandId,
          campaign_id: null, // Direct pitch - no campaign
          subject: subject,
          body: body,
          sequence_step: 1,
          sent_at: new Date().toISOString(),
          reply_status: 'sent',
          gmail_message_id: result.messageId,
          gmail_thread_id: result.threadId,
          rfc_message_id: result.rfcMessageId,
        });
      
      if (seqError) {
        logStep('Failed to create email_sequences entry', { error: seqError.message });
        // Don't fail the request - email was already sent successfully
      } else {
        logStep('Email sequence entry created for direct pitch');
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        messageId: result.messageId,
        threadId: result.threadId,
        emailsRemaining: {
          daily: dailyRemaining - 1,
          monthly: monthlyLimit - emailsUsed - 1
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    logStep('Unexpected error', { error: error instanceof Error ? error.message : String(error) });
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
