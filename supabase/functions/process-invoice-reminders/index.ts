import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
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
    
    console.log(`[PROCESS-INVOICE-REMINDERS] Daily usage reset for user ${userId}`);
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
    // Verify cron secret
    const authHeader = req.headers.get('Authorization');
    const cronSecret = Deno.env.get('CRON_SECRET');
    
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      console.log('[PROCESS-INVOICE-REMINDERS] Unauthorized request - invalid or missing cron secret');
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    console.log('[PROCESS-INVOICE-REMINDERS] Starting reminder processing...');

    // Get current date (start of day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Fetch all invoices with unsent reminders that are due
    // Join with invoice_reminders to find reminders that should be sent today
    const { data: reminders, error: fetchError } = await supabase
      .from('invoice_reminders')
      .select(`
        id,
        reminder_type,
        subject,
        body,
        days_offset,
        sent_at,
        invoice_id,
        invoices!inner (
          id,
          invoice_number,
          brand_name,
          brand_contact_email,
          brand_contact_name,
          due_date,
          amount,
          currency,
          status,
          creator_email,
          user_id
        )
      `)
      .is('sent_at', null);

    if (fetchError) {
      console.error('[PROCESS-INVOICE-REMINDERS] Error fetching reminders:', fetchError);
      throw fetchError;
    }

    console.log(`[PROCESS-INVOICE-REMINDERS] Found ${reminders?.length || 0} unsent reminders`);

    let sentCount = 0;
    let skippedCount = 0;
    let limitedCount = 0;

    // Group reminders by user to check limits
    const remindersByUser: Record<string, typeof reminders> = {};
    for (const reminder of reminders || []) {
      const invoice = reminder.invoices as any;
      const userId = invoice.user_id;
      if (!remindersByUser[userId]) {
        remindersByUser[userId] = [];
      }
      remindersByUser[userId].push(reminder);
    }

    // Process reminders user by user
    for (const [userId, userReminders] of Object.entries(remindersByUser)) {
      // Fetch user subscription
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (!subscription) {
        console.log(`[PROCESS-INVOICE-REMINDERS] No subscription for user ${userId}, skipping`);
        skippedCount += userReminders.length;
        continue;
      }

      // Check and reset daily usage if needed
      const { emailsDailyUsed, emailsDailyLimit } = await checkAndResetDailyUsage(
        supabase, 
        userId, 
        subscription
      );

      // Monthly limits
      const emailsLimit = subscription.emails_limit || 0;
      const emailsUsed = subscription.emails_used || 0;
      const remainingMonthly = emailsLimit - emailsUsed;
      const remainingDaily = emailsDailyLimit - emailsDailyUsed;

      console.log(`[PROCESS-INVOICE-REMINDERS] User ${userId} limits - Daily: ${remainingDaily}, Monthly: ${remainingMonthly}`);

      // Check if user has Gmail connected
      const gmailTokens = await getGmailTokens(supabase, userId);
      
      if (!gmailTokens) {
        console.log(`[PROCESS-INVOICE-REMINDERS] Gmail not connected for user ${userId}, skipping`);
        skippedCount += userReminders.length;
        continue;
      }

      let userSent = 0;

      for (const reminder of userReminders) {
        const invoice = reminder.invoices as any;
        
        // Skip if invoice is already paid or cancelled
        if (invoice.status === 'paid' || invoice.status === 'cancelled') {
          console.log(`[PROCESS-INVOICE-REMINDERS] Skipping reminder ${reminder.id} - invoice is ${invoice.status}`);
          skippedCount++;
          continue;
        }

        // Calculate the send date based on due_date + days_offset
        const dueDate = new Date(invoice.due_date);
        dueDate.setHours(0, 0, 0, 0);
        
        const sendDate = new Date(dueDate);
        sendDate.setDate(sendDate.getDate() + reminder.days_offset);

        // Check if today is the send date
        if (today.getTime() !== sendDate.getTime()) {
          // Not time to send yet
          continue;
        }

        // Check limits
        const currentRemainingDaily = remainingDaily - userSent;
        const currentRemainingMonthly = remainingMonthly - userSent;

        if (currentRemainingDaily <= 0 || currentRemainingMonthly <= 0) {
          console.log(`[PROCESS-INVOICE-REMINDERS] Limit reached for user ${userId}, skipping reminder ${reminder.id}`);
          limitedCount++;
          continue;
        }

        console.log(`[PROCESS-INVOICE-REMINDERS] Processing reminder ${reminder.id} (${reminder.reminder_type}) for invoice ${invoice.invoice_number}`);

        try {
          // Format body with line breaks for HTML
          const htmlBody = reminder.body.split('\n').map((line: string) => `<p>${line || '&nbsp;'}</p>`).join('');

          // Send via Gmail API
          const gmailResult = await sendViaGmail(
            gmailTokens.access_token,
            gmailTokens.email_address,
            {
              to: invoice.brand_contact_email,
              subject: reminder.subject,
              html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">${htmlBody}</div>`,
            }
          );

          if (!gmailResult.success) {
            console.error(`[PROCESS-INVOICE-REMINDERS] Gmail send failed for reminder ${reminder.id}:`, gmailResult.error);
            continue;
          }

          console.log(`[PROCESS-INVOICE-REMINDERS] Sent reminder ${reminder.id} via Gmail`);

          // Update sent_at timestamp
          const { error: updateError } = await supabase
            .from('invoice_reminders')
            .update({ sent_at: new Date().toISOString() })
            .eq('id', reminder.id);

          if (updateError) {
            console.error(`[PROCESS-INVOICE-REMINDERS] Failed to update sent_at for reminder ${reminder.id}:`, updateError);
          }

          userSent++;
          sentCount++;
        } catch (sendError) {
          console.error(`[PROCESS-INVOICE-REMINDERS] Error processing reminder ${reminder.id}:`, sendError);
        }
      }

      // Update subscription usage for this user
      if (userSent > 0) {
        await supabase
          .from('subscriptions')
          .update({ 
            emails_used: emailsUsed + userSent,
            emails_daily_used: emailsDailyUsed + userSent,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId);
        
        console.log(`[PROCESS-INVOICE-REMINDERS] Updated user ${userId} subscription usage: +${userSent} emails`);
      }
    }

    console.log(`[PROCESS-INVOICE-REMINDERS] Complete. Sent: ${sentCount}, Skipped: ${skippedCount}, Limited: ${limitedCount}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        sent: sentCount, 
        skipped: skippedCount,
        limited: limitedCount
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[PROCESS-INVOICE-REMINDERS] Error:', error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});