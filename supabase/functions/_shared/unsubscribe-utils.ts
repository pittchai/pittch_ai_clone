// Unsubscribe utilities for email sending functions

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

// Base64url encode helper
function base64UrlEncode(str: string): string {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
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

// Generate unsubscribe link
export async function generateUnsubscribeLink(
  email: string,
  userId: string,
  campaignId: string | null
): Promise<string> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const token = await generateUnsubscribeToken(email, userId, campaignId);
  return `${supabaseUrl}/functions/v1/handle-unsubscribe?token=${token}`;
}

// Generate unsubscribe footer HTML
export async function generateUnsubscribeFooter(
  email: string,
  userId: string,
  campaignId: string | null
): Promise<string> {
  const unsubscribeLink = await generateUnsubscribeLink(email, userId, campaignId);
  return `
<br><br>
<div style="border-top: 1px solid #e5e5e5; margin-top: 24px; padding-top: 16px;">
  <p style="font-size: 11px; color: #888888; margin: 0; line-height: 1.5;">
    If you no longer wish to receive emails from this creator, 
    <a href="${unsubscribeLink}" style="color: #666666; text-decoration: underline;">click here to unsubscribe</a>.
  </p>
</div>`;
}

// Check if an email is unsubscribed for a specific user
export async function isEmailUnsubscribed(
  supabase: any,
  email: string,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('email_unsubscribes')
    .select('id')
    .eq('email', email.toLowerCase())
    .eq('user_id', userId)
    .maybeSingle();
  
  return !!data;
}

// Get all unsubscribed emails for a user
export async function getUnsubscribedEmails(
  supabase: any,
  userId: string
): Promise<Set<string>> {
  const { data } = await supabase
    .from('email_unsubscribes')
    .select('email')
    .eq('user_id', userId);
  
  return new Set((data || []).map((u: { email: string }) => u.email.toLowerCase()));
}
