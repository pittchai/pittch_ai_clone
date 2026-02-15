import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decryptToken, isEncrypted } from "../_shared/token-encryption.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Create Supabase client with user's token
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get user from token
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      throw new Error('Invalid user token');
    }

    console.log(`[gmail-disconnect] User ${user.id} requesting Gmail disconnect`);

    // Create admin client to access email_providers table
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the user's Gmail connection including tokens
    const { data: provider, error: providerError } = await supabaseAdmin
      .from('email_providers')
      .select('id, refresh_token')
      .eq('user_id', user.id)
      .eq('provider', 'gmail')
      .single();

    if (providerError) {
      if (providerError.code === 'PGRST116') {
        // No connection found, nothing to disconnect
        console.log(`[gmail-disconnect] No Gmail connection found for user ${user.id}`);
        return new Response(
          JSON.stringify({ success: true, message: 'No Gmail connection found' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw providerError;
    }

    let revokeSuccess = false;
    let revokeError = null;

    // Try to revoke the token with Google
    if (provider.refresh_token) {
      try {
        // Decrypt the token if encrypted
        let refreshToken = provider.refresh_token;
        if (isEncrypted(refreshToken)) {
          refreshToken = await decryptToken(refreshToken);
        }

        console.log(`[gmail-disconnect] Revoking token with Google for user ${user.id}`);

        // Call Google's revocation endpoint
        const revokeResponse = await fetch(
          `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          }
        );

        if (revokeResponse.ok) {
          console.log(`[gmail-disconnect] Successfully revoked token with Google`);
          revokeSuccess = true;
        } else {
          const errorText = await revokeResponse.text();
          console.warn(`[gmail-disconnect] Google revocation returned ${revokeResponse.status}: ${errorText}`);
          // Continue anyway - token may already be invalid
          revokeError = `Google returned ${revokeResponse.status}`;
        }
      } catch (error) {
        console.error(`[gmail-disconnect] Error revoking token:`, error);
        revokeError = error instanceof Error ? error.message : 'Unknown error';
        // Continue with database cleanup even if revocation fails
      }
    }

    // Delete email replies data
    const { error: repliesError } = await supabaseAdmin
      .from('email_replies')
      .delete()
      .eq('user_id', user.id);

    if (repliesError) {
      console.error(`[gmail-disconnect] Error deleting email_replies:`, repliesError);
    } else {
      console.log(`[gmail-disconnect] Deleted email_replies for user ${user.id}`);
    }

    // Delete the email provider connection
    const { error: deleteError } = await supabaseAdmin
      .from('email_providers')
      .delete()
      .eq('user_id', user.id)
      .eq('provider', 'gmail');

    if (deleteError) {
      throw deleteError;
    }

    console.log(`[gmail-disconnect] Successfully disconnected Gmail for user ${user.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        revokedWithGoogle: revokeSuccess,
        revokeError: revokeError,
        message: revokeSuccess 
          ? 'Gmail access revoked and all data deleted'
          : 'Gmail disconnected and data deleted (token may have already been invalid)',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[gmail-disconnect] Error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
