import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[RESET-MONTHLY-USAGE] ${step}${detailsStr}`);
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

  try {
    logStep("Function started - checking for expired billing periods");

    const now = new Date();
    const nowIso = now.toISOString();

    // Find all subscriptions where billing_period_end has passed
    const { data: expiredSubscriptions, error: fetchError } = await supabaseClient
      .from('subscriptions')
      .select('*')
      .lte('billing_period_end', nowIso)
      .neq('plan', 'free');

    if (fetchError) throw fetchError;

    logStep("Found expired billing periods", { count: expiredSubscriptions?.length || 0 });

    if (!expiredSubscriptions || expiredSubscriptions.length === 0) {
      // Also check for subscriptions without a billing_period_end set
      const { data: unsetSubscriptions, error: unsetError } = await supabaseClient
        .from('subscriptions')
        .select('*')
        .is('billing_period_end', null)
        .neq('plan', 'free');

      if (unsetError) throw unsetError;

      if (unsetSubscriptions && unsetSubscriptions.length > 0) {
        logStep("Setting initial billing periods", { count: unsetSubscriptions.length });
        
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);

        for (const sub of unsetSubscriptions) {
          await supabaseClient
            .from('subscriptions')
            .update({
              billing_period_start: nowIso,
              billing_period_end: nextMonth.toISOString(),
            })
            .eq('id', sub.id);
        }
      }

      return new Response(JSON.stringify({ 
        message: "No expired billing periods to reset",
        reset: 0,
        initialized: unsetSubscriptions?.length || 0
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    let reset = 0;

    for (const subscription of expiredSubscriptions) {
      try {
        const nextMonth = new Date(now);
        nextMonth.setMonth(nextMonth.getMonth() + 1);

        // Reset all usage counters including unlocks
        const { error: updateError } = await supabaseClient
          .from('subscriptions')
          .update({
            contacts_used: 0,
            emails_used: 0,
            ai_credits_used: 0,
            unlocks_used: 0,
            unlocks_daily_used: 0,
            unlocks_daily_reset_at: nowIso,
            billing_period_start: nowIso,
            billing_period_end: nextMonth.toISOString(),
          })
          .eq('id', subscription.id);

        if (updateError) {
          logStep("Failed to reset subscription", { 
            subscriptionId: subscription.id, 
            error: updateError.message 
          });
        } else {
          // Also clear unlocked_emails for this user
          await supabaseClient
            .from('unlocked_emails')
            .delete()
            .eq('user_id', subscription.user_id);
          
          logStep("Reset subscription usage and cleared unlocked emails", { 
            subscriptionId: subscription.id,
            userId: subscription.user_id,
            plan: subscription.plan
          });
          reset++;
        }
      } catch (resetError) {
        logStep("Error resetting subscription", { 
          subscriptionId: subscription.id, 
          error: resetError 
        });
      }
    }

    logStep("Reset complete", { reset });

    return new Response(JSON.stringify({ 
      message: "Monthly usage reset complete",
      reset 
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