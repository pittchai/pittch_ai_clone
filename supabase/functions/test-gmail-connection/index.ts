import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getGmailTokens } from "../_shared/gmail-sender.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Get authenticated user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Not authenticated' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('[TEST-GMAIL] Testing connection for user:', user.id);

    // Get Gmail tokens
    const gmailTokens = await getGmailTokens(supabase, user.id);
    
    if (!gmailTokens) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Gmail not connected',
          code: 'NOT_CONNECTED'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify token scopes by calling Gmail API's tokeninfo endpoint
    const tokenInfoResponse = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${gmailTokens.access_token}`
    );
    
    const tokenInfo = await tokenInfoResponse.json();
    
    if (tokenInfo.error) {
      console.error('[TEST-GMAIL] Token info error:', tokenInfo);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Token is invalid or expired. Please reconnect Gmail.',
          code: 'TOKEN_INVALID'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('[TEST-GMAIL] Token scopes:', tokenInfo.scope);

    // Check if gmail.send scope is present
    const scopes = tokenInfo.scope?.split(' ') || [];
    const hasSendScope = scopes.some((s: string) => 
      s.includes('gmail.send') || s.includes('mail.google.com')
    );

    if (!hasSendScope) {
      console.error('[TEST-GMAIL] Missing gmail.send scope. Available scopes:', scopes);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Gmail is missing send permissions. Please disconnect and reconnect Gmail to grant the required permissions.',
          code: 'SCOPE_MISSING',
          scopes: scopes
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // gmail.send scope is present - connection is healthy
    console.log('[TEST-GMAIL] Connection verified for:', gmailTokens.email_address);

    return new Response(
      JSON.stringify({ 
        success: true, 
        email: gmailTokens.email_address,
        message: 'Gmail connection is healthy and has all required permissions.'
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[TEST-GMAIL] Error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error',
        code: 'UNKNOWN_ERROR'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
