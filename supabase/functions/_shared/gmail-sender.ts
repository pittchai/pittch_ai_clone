// deno-lint-ignore-file no-explicit-any
import { encryptToken, decryptToken, isEncrypted } from './token-encryption.ts';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content?: string; // base64 for Gmail
    path?: string; // URL for Resend (avoids memory limits)
  }>;
}

interface GmailTokens {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  email_address: string;
}

export async function refreshGmailToken(
  supabase: any,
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
    // Decrypt refresh token if it's encrypted
    let decryptedRefreshToken = refreshToken;
    if (isEncrypted(refreshToken)) {
      decryptedRefreshToken = await decryptToken(refreshToken);
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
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
      
      // Mark user as needing reauth for invalid_grant errors
      if (data.error === 'invalid_grant') {
        console.log(`[GMAIL] Marking user ${userId} as needs_reauth due to: ${data.error_description || data.error}`);
        await supabase
          .from('email_providers')
          .update({ needs_reauth: true, updated_at: new Date().toISOString() })
          .eq('user_id', userId)
          .eq('provider', 'gmail');
      }
      
      return null;
    }

    // Encrypt the new access token before storing
    const encryptedAccessToken = await encryptToken(data.access_token);
    
    // Update stored token with encrypted value and clear needs_reauth flag
    const expiresAt = new Date(Date.now() + (data.expires_in * 1000)).toISOString();
    await supabase
      .from('email_providers')
      .update({
        access_token: encryptedAccessToken,
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
        needs_reauth: false,
      })
      .eq('user_id', userId)
      .eq('provider', 'gmail');

    // Return the decrypted token for immediate use
    return data.access_token;
  } catch (error) {
    console.error('Error refreshing token:', error);
    return null;
  }
}

export async function getGmailTokens(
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

  // Decrypt tokens if they are encrypted
  let accessToken = tokenData.access_token;
  const refreshToken = tokenData.refresh_token;
  
  if (isEncrypted(accessToken)) {
    accessToken = await decryptToken(accessToken);
  }

  // Check if token is expired or about to expire (5 min buffer)
  const expiresAt = new Date(tokenData.expires_at);
  const now = new Date();
  const bufferMs = 5 * 60 * 1000; // 5 minutes

  if (expiresAt.getTime() - now.getTime() < bufferMs) {
    console.log('Token expired or expiring soon, refreshing...');
    const newAccessToken = await refreshGmailToken(supabase, userId, refreshToken);
    if (newAccessToken) {
      accessToken = newAccessToken;
    } else {
      return null;
    }
  }

  // Return decrypted tokens for use
  return {
    access_token: accessToken,
    refresh_token: isEncrypted(refreshToken) ? await decryptToken(refreshToken) : refreshToken,
    expires_at: tokenData.expires_at,
    email_address: tokenData.email_address,
  };
}

function createMimeMessage(
  from: string,
  to: string,
  subject: string,
  html: string,
  attachments?: EmailOptions['attachments'],
  customHeaders?: Record<string, string>
): string {
  const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  
  let message = '';
  message += `From: ${from}\r\n`;
  message += `To: ${to}\r\n`;
  message += `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=\r\n`;
  
  // Add custom headers (e.g., Message-ID, X-Pittch-Campaign-Id)
  if (customHeaders) {
    for (const [key, value] of Object.entries(customHeaders)) {
      message += `${key}: ${value}\r\n`;
    }
  }
  
  message += `MIME-Version: 1.0\r\n`;
  
  if (attachments && attachments.length > 0) {
    message += `Content-Type: multipart/mixed; boundary="${boundary}"\r\n\r\n`;
    
    // HTML part
    message += `--${boundary}\r\n`;
    message += `Content-Type: text/html; charset=UTF-8\r\n`;
    message += `Content-Transfer-Encoding: base64\r\n\r\n`;
    message += btoa(unescape(encodeURIComponent(html))) + '\r\n';
    
    // Attachments
    for (const attachment of attachments) {
      message += `--${boundary}\r\n`;
      message += `Content-Type: application/pdf; name="${attachment.filename}"\r\n`;
      message += `Content-Disposition: attachment; filename="${attachment.filename}"\r\n`;
      message += `Content-Transfer-Encoding: base64\r\n\r\n`;
      message += attachment.content + '\r\n';
    }
    
    message += `--${boundary}--\r\n`;
  } else {
    message += `Content-Type: text/html; charset=UTF-8\r\n`;
    message += `Content-Transfer-Encoding: base64\r\n\r\n`;
    message += btoa(unescape(encodeURIComponent(html)));
  }
  
  return message;
}

// Extended options for sending emails with tracking
export interface SendViaGmailOptions extends EmailOptions {
  campaignId?: string;
  brandId?: string;
  rfcMessageId?: string;  // Pre-generated Message-ID for reply tracking
  unsubscribeUrl?: string;  // URL for List-Unsubscribe header
}

// Generate a unique RFC Message-ID
export function generateRfcMessageId(): string {
  const uuid = crypto.randomUUID();
  return `<${uuid}@pittch.ai>`;
}

export async function sendViaGmail(
  accessToken: string,
  fromEmail: string,
  options: SendViaGmailOptions
): Promise<{ 
  success: boolean; 
  messageId?: string;  // Gmail's message ID
  threadId?: string;   // Gmail's thread ID for reply matching
  rfcMessageId?: string;  // Our RFC Message-ID header
  error?: string 
}> {
  try {
    // Generate or use provided RFC Message-ID
    const rfcMessageId = options.rfcMessageId || generateRfcMessageId();
    
    // Build custom headers for reply tracking
    const customHeaders: Record<string, string> = {
      'Message-ID': rfcMessageId,
    };
    
    if (options.campaignId) {
      customHeaders['X-Pittch-Campaign-Id'] = options.campaignId;
    }
    if (options.brandId) {
      customHeaders['X-Pittch-Brand-Id'] = options.brandId;
    }
    
    // Add List-Unsubscribe header for email client support (one-click unsubscribe in Gmail/Outlook)
    if (options.unsubscribeUrl) {
      customHeaders['List-Unsubscribe'] = `<${options.unsubscribeUrl}>`;
      customHeaders['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
    }
    
    const mimeMessage = createMimeMessage(
      fromEmail,
      options.to,
      options.subject,
      options.html,
      options.attachments,
      customHeaders
    );

    // Base64url encode the message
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
      body: JSON.stringify({
        raw: encodedMessage,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('Gmail API error:', result);
      return { success: false, error: result.error?.message || 'Gmail API error' };
    }

    // Return both Gmail's message ID and thread ID for reply tracking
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
