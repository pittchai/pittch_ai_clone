import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Accept cron secret or anon key
  const cronSecret = req.headers.get('x-cron-secret');
  const expectedSecret = Deno.env.get('CRON_SECRET');
  const authHeader = req.headers.get('Authorization');
  const expectedAnon = Deno.env.get('SUPABASE_ANON_KEY');

  const hasCronSecret = expectedSecret && cronSecret && cronSecret === expectedSecret;
  const hasAnonAuth = authHeader && expectedAnon && authHeader === `Bearer ${expectedAnon}`;

  if (!hasCronSecret && !hasAnonAuth) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const now = new Date();
    console.log(`[RESET-DAILY] Starting daily email usage reset at ${now.toISOString()}`);

    // Find all subscriptions where emails_daily_reset_at is in the past and emails_daily_used > 0
    const { data: staleSubscriptions, error: fetchError } = await supabase
      .from('subscriptions')
      .select('user_id, emails_daily_used, emails_daily_reset_at')
      .gt('emails_daily_used', 0)
      .lt('emails_daily_reset_at', now.toISOString());

    if (fetchError) {
      console.error('[RESET-DAILY] Error fetching stale subscriptions:', fetchError);
      throw fetchError;
    }

    console.log(`[RESET-DAILY] Found ${staleSubscriptions?.length || 0} subscriptions to reset`);

    if (!staleSubscriptions || staleSubscriptions.length === 0) {
      return new Response(
        JSON.stringify({ success: true, reset: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Calculate tomorrow midnight UTC for the new reset time
    const tomorrow = new Date(now);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(0, 0, 0, 0);

    // Reset each subscription
    const userIds = staleSubscriptions.map(s => s.user_id);
    
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        emails_daily_used: 0,
        emails_daily_reset_at: tomorrow.toISOString(),
      })
      .in('user_id', userIds);

    if (updateError) {
      console.error('[RESET-DAILY] Error resetting subscriptions:', updateError);
      throw updateError;
    }

    console.log(`[RESET-DAILY] Successfully reset ${userIds.length} subscriptions. Next reset: ${tomorrow.toISOString()}`);

    return new Response(
      JSON.stringify({ success: true, reset: userIds.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error('[RESET-DAILY] Fatal error:', msg);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
