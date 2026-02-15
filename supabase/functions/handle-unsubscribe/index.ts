import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Generate HMAC signature for token validation
async function generateHmac(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const dataBytes = encoder.encode(data);
  
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  
  const signature = await crypto.subtle.sign("HMAC", key, dataBytes);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Verify HMAC signature
async function verifyHmac(data: string, signature: string, secret: string): Promise<boolean> {
  const expectedSignature = await generateHmac(data, secret);
  return signature === expectedSignature;
}

// Base64url encode/decode helpers
function base64UrlEncode(str: string): string {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): string {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return atob(str);
}

// Generate unsubscribe token
export async function generateUnsubscribeToken(
  email: string, 
  userId: string, 
  campaignId: string | null
): Promise<string> {
  const secret = Deno.env.get('TOKEN_ENCRYPTION_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const timestamp = Date.now();
  const data = `${email}:${userId}:${campaignId || 'all'}:${timestamp}`;
  const signature = await generateHmac(data, secret);
  const token = base64UrlEncode(`${data}:${signature}`);
  return token;
}

// Parse and verify unsubscribe token
async function parseUnsubscribeToken(token: string): Promise<{
  email: string;
  userId: string;
  campaignId: string | null;
  timestamp: number;
} | null> {
  try {
    const secret = Deno.env.get('TOKEN_ENCRYPTION_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const decoded = base64UrlDecode(token);
    const parts = decoded.split(':');
    
    if (parts.length < 5) return null;
    
    const signature = parts.pop()!;
    const data = parts.join(':');
    
    // Verify signature
    const isValid = await verifyHmac(data, signature, secret);
    if (!isValid) {
      console.error('Invalid token signature');
      return null;
    }
    
    const [email, userId, campaignId, timestampStr] = parts;
    const timestamp = parseInt(timestampStr, 10);
    
    // Token expires after 30 days
    const maxAge = 30 * 24 * 60 * 60 * 1000;
    if (Date.now() - timestamp > maxAge) {
      console.error('Token expired');
      return null;
    }
    
    return {
      email,
      userId,
      campaignId: campaignId === 'all' ? null : campaignId,
      timestamp,
    };
  } catch (error) {
    console.error('Error parsing token:', error);
    return null;
  }
}

// HTML templates
const successHtml = (email: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Unsubscribed Successfully | Pittch</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: #ffffff;
      border-radius: 24px;
      padding: 48px 40px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
    }
    .logo {
      font-size: 28px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 32px;
      letter-spacing: -0.5px;
    }
    .logo span {
      color: #6366f1;
    }
    .icon {
      width: 72px;
      height: 72px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
      box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.4);
    }
    .icon svg {
      width: 36px;
      height: 36px;
      color: white;
    }
    h1 {
      color: #1f2937;
      font-size: 26px;
      font-weight: 700;
      margin-bottom: 16px;
    }
    .message {
      color: #6b7280;
      font-size: 16px;
      line-height: 1.7;
      margin-bottom: 8px;
    }
    .email {
      display: inline-block;
      background: #f3f4f6;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 600;
      color: #374151;
      font-size: 14px;
      margin: 16px 0;
      word-break: break-all;
    }
    .footer {
      margin-top: 32px;
      padding-top: 24px;
      border-top: 1px solid #e5e7eb;
      font-size: 13px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">Pitt<span>ch</span></div>
    <div class="icon">
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path>
      </svg>
    </div>
    <h1>You've Been Unsubscribed</h1>
    <p class="message">The following email has been removed from the mailing list:</p>
    <div class="email">${email}</div>
    <p class="message">You will no longer receive outreach emails from this creator.</p>
    <p class="footer">You can safely close this page.</p>
  </div>
</body>
</html>
`;

const errorHtml = (message: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Unsubscribe Error | Pittch</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: #ffffff;
      border-radius: 24px;
      padding: 48px 40px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
    }
    .logo {
      font-size: 28px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 32px;
      letter-spacing: -0.5px;
    }
    .logo span {
      color: #6366f1;
    }
    .icon {
      width: 72px;
      height: 72px;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
      box-shadow: 0 10px 25px -5px rgba(239, 68, 68, 0.4);
    }
    .icon svg {
      width: 36px;
      height: 36px;
      color: white;
    }
    h1 {
      color: #1f2937;
      font-size: 26px;
      font-weight: 700;
      margin-bottom: 16px;
    }
    .message {
      color: #6b7280;
      font-size: 16px;
      line-height: 1.7;
    }
    .footer {
      margin-top: 32px;
      padding-top: 24px;
      border-top: 1px solid #e5e7eb;
      font-size: 13px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">Pitt<span>ch</span></div>
    <div class="icon">
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path>
      </svg>
    </div>
    <h1>Something Went Wrong</h1>
    <p class="message">${message}</p>
    <p class="footer">Please try the link again or contact the sender.</p>
  </div>
</body>
</html>
`;

const alreadyUnsubscribedHtml = (email: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Already Unsubscribed | Pittch</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: #ffffff;
      border-radius: 24px;
      padding: 48px 40px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
    }
    .logo {
      font-size: 28px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 32px;
      letter-spacing: -0.5px;
    }
    .logo span {
      color: #6366f1;
    }
    .icon {
      width: 72px;
      height: 72px;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 24px;
      box-shadow: 0 10px 25px -5px rgba(59, 130, 246, 0.4);
    }
    .icon svg {
      width: 36px;
      height: 36px;
      color: white;
    }
    h1 {
      color: #1f2937;
      font-size: 26px;
      font-weight: 700;
      margin-bottom: 16px;
    }
    .message {
      color: #6b7280;
      font-size: 16px;
      line-height: 1.7;
      margin-bottom: 8px;
    }
    .email {
      display: inline-block;
      background: #f3f4f6;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 600;
      color: #374151;
      font-size: 14px;
      margin: 16px 0;
      word-break: break-all;
    }
    .footer {
      margin-top: 32px;
      padding-top: 24px;
      border-top: 1px solid #e5e7eb;
      font-size: 13px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">Pitt<span>ch</span></div>
    <div class="icon">
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
      </svg>
    </div>
    <h1>Already Unsubscribed</h1>
    <p class="message">This email was previously removed from the mailing list:</p>
    <div class="email">${email}</div>
    <p class="message">No further action is needed.</p>
    <p class="footer">You can safely close this page.</p>
  </div>
</body>
</html>
`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const token = url.searchParams.get('token');

  if (!token) {
    return new Response(errorHtml('Invalid unsubscribe link. No token provided.'), {
      headers: { ...corsHeaders, "Content-Type": "text/html" },
      status: 400,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Parse and verify token
    const tokenData = await parseUnsubscribeToken(token);
    
    if (!tokenData) {
      return new Response(errorHtml('Invalid or expired unsubscribe link. Please contact the sender directly.'), {
        headers: { ...corsHeaders, "Content-Type": "text/html" },
        status: 400,
      });
    }

    const { email, userId, campaignId } = tokenData;

    // Get client IP for logging
    const forwardedFor = req.headers.get('x-forwarded-for');
    const ipAddress = forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown';

    // Check if already unsubscribed
    const { data: existing } = await supabaseClient
      .from('email_unsubscribes')
      .select('id')
      .eq('email', email.toLowerCase())
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      console.log(`[UNSUBSCRIBE] Already unsubscribed: ${email} from user ${userId}`);
      return new Response(alreadyUnsubscribedHtml(email), {
        headers: { ...corsHeaders, "Content-Type": "text/html" },
        status: 200,
      });
    }

    // Insert unsubscribe record
    const { error: insertError } = await supabaseClient
      .from('email_unsubscribes')
      .insert({
        email: email.toLowerCase(),
        user_id: userId,
        campaign_id: campaignId,
        ip_address: ipAddress,
        reason: 'User clicked unsubscribe link',
      });

    if (insertError) {
      console.error('[UNSUBSCRIBE] Insert error:', insertError);
      return new Response(errorHtml('Failed to process unsubscribe request. Please try again later.'), {
        headers: { ...corsHeaders, "Content-Type": "text/html" },
        status: 500,
      });
    }

    console.log(`[UNSUBSCRIBE] Successfully unsubscribed: ${email} from user ${userId}, campaign ${campaignId || 'all'}`);

    return new Response(successHtml(email), {
      headers: { ...corsHeaders, "Content-Type": "text/html" },
      status: 200,
    });

  } catch (error) {
    console.error('[UNSUBSCRIBE] Error:', error);
    return new Response(errorHtml('An unexpected error occurred. Please try again later.'), {
      headers: { ...corsHeaders, "Content-Type": "text/html" },
      status: 500,
    });
  }
});
