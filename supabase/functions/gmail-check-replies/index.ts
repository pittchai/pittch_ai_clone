import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { getGmailTokens } from '../_shared/gmail-sender.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

// Time budget: stop processing 20s before the 150s edge function limit
const MAX_EXECUTION_MS = 130_000;
const startTime = Date.now();

function hasTimeBudget(): boolean {
  return (Date.now() - startTime) < MAX_EXECUTION_MS;
}

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[GMAIL-CHECK-REPLIES] ${step}${detailsStr}`);
};

// Classify reply type based on headers and content
function classifyReply(
  headers: Record<string, string>, 
  fromEmail: string, 
  subject: string
): 'human_reply' | 'auto_reply' | 'bounce' | 'other' {
  const from = fromEmail.toLowerCase();
  const subjectLower = subject.toLowerCase();
  
  // BOUNCE detection
  if (from.includes('mailer-daemon') ||
      from.includes('postmaster') ||
      from.includes('mail-delivery') ||
      headers['Content-Type']?.includes('multipart/report') ||
      /undelivered|delivery failed|failure notice|mail delivery|returned mail|undeliverable/i.test(subjectLower)) {
    return 'bounce';
  }
  
  // AUTO-REPLY detection
  const autoSubmitted = headers['Auto-Submitted']?.toLowerCase();
  if (autoSubmitted && autoSubmitted !== 'no') {
    return 'auto_reply';
  }
  
  const precedence = headers['Precedence']?.toLowerCase();
  if (precedence === 'bulk' || precedence === 'junk' || precedence === 'list') {
    return 'auto_reply';
  }
  
  if (/out of office|automatic reply|auto-reply|autoreply|on vacation|away from|will be out/i.test(subjectLower)) {
    return 'auto_reply';
  }
  
  // Check X-Auto-Response-Suppress header
  if (headers['X-Auto-Response-Suppress']) {
    return 'auto_reply';
  }
  
  return 'human_reply';
}

// Parse headers from Gmail message payload
function parseHeaders(payload: { headers?: Array<{ name: string; value: string }> }): Record<string, string> {
  const headers: Record<string, string> = {};
  if (payload.headers) {
    for (const header of payload.headers) {
      headers[header.name] = header.value;
    }
  }
  return headers;
}

// Extract email from "Name <email>" format
function extractEmail(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  return match ? match[1] : fromHeader;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Verify cron secret OR valid Authorization header (for pg_cron compatibility)
  const cronSecret = req.headers.get('x-cron-secret');
  const expectedSecret = Deno.env.get('CRON_SECRET');
  const authHeader = req.headers.get('Authorization');
  const expectedAnon = Deno.env.get('SUPABASE_ANON_KEY');
  
  // Accept either cron secret or valid anon key (for pg_cron scheduling)
  const hasCronSecret = expectedSecret && cronSecret && cronSecret === expectedSecret;
  const hasAnonAuth = authHeader && expectedAnon && authHeader === `Bearer ${expectedAnon}`;
  
  if (!hasCronSecret && !hasAnonAuth) {
    logStep("Unauthorized request - invalid or missing credentials");
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    logStep("Starting reply check");

    // Get all email providers with gmail.readonly scope, excluding those needing reauth
    const { data: emailProviders, error: providerError } = await supabase
      .from('email_providers')
      .select('user_id, email_address, granted_scopes, needs_reauth')
      .eq('provider', 'gmail')
      .or('needs_reauth.is.null,needs_reauth.eq.false');

    if (providerError) throw providerError;

    logStep("Found email providers (excluding needs_reauth)", { count: emailProviders?.length || 0 });

    // Filter to users with gmail.readonly scope
    const usersWithReadScope = (emailProviders || []).filter(
      p => p.granted_scopes?.includes('https://www.googleapis.com/auth/gmail.readonly')
    );

    logStep("Users with read scope", { count: usersWithReadScope.length });

    let totalProcessed = 0;
    let repliesFound = 0;
    let errors = 0;
    let stoppedEarly = false;

    for (const provider of usersWithReadScope) {
      if (!hasTimeBudget()) {
        stoppedEarly = true;
        logStep("Time budget exceeded, stopping early", { 
          processedUsers: totalProcessed,
          elapsedMs: Date.now() - startTime
        });
        break;
      }

      try {
        const userId = provider.user_id;
        
        // Get Gmail tokens
        const gmailTokens = await getGmailTokens(supabase, userId);
        if (!gmailTokens) {
          logStep("No valid Gmail tokens for user - skipping", { 
            userId, 
            email: provider.email_address,
          });
          continue;
        }

        // Get email sequences with Gmail thread IDs from last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        // Query 1: Campaign-linked sequences
        const { data: campaignSequences, error: seqError1 } = await supabase
          .from('email_sequences')
          .select(`
            id,
            campaign_id,
            brand_id,
            gmail_thread_id,
            gmail_message_id,
            rfc_message_id,
            reply_status,
            sent_at,
            campaigns!inner(user_id)
          `)
          .eq('campaigns.user_id', userId)
          .not('gmail_thread_id', 'is', null)
          .gte('sent_at', thirtyDaysAgo.toISOString())
          .in('reply_status', ['sent', 'auto_reply', 'bounce']);

        if (seqError1) {
          logStep("Error fetching campaign sequences", { userId, error: seqError1.message });
          errors++;
          continue;
        }

        // Query 2: Direct pitch sequences (campaign_id is NULL)
        // Join via brands table to find user's direct pitches
        const { data: directPitchSequences, error: seqError2 } = await supabase
          .from('email_sequences')
          .select(`
            id,
            campaign_id,
            brand_id,
            gmail_thread_id,
            gmail_message_id,
            rfc_message_id,
            reply_status,
            sent_at,
            brands!inner(campaign_id)
          `)
          .is('campaign_id', null)
          .not('gmail_thread_id', 'is', null)
          .gte('sent_at', thirtyDaysAgo.toISOString())
          .in('reply_status', ['sent', 'auto_reply', 'bounce']);

        if (seqError2) {
          logStep("Error fetching direct pitch sequences", { userId, error: seqError2.message });
          // Don't skip — still process campaign sequences
        }

        // For direct pitches, we need to filter by user ownership via the brand's campaign
        let filteredDirectPitches: typeof directPitchSequences = [];
        if (directPitchSequences && directPitchSequences.length > 0) {
          const directBrandIds = [...new Set(directPitchSequences.map(s => s.brand_id))];
          const { data: userBrands } = await supabase
            .from('brands')
            .select('id, campaign_id')
            .in('id', directBrandIds);
          
          if (userBrands) {
            const campaignIdsToCheck = [...new Set(userBrands.map(b => b.campaign_id).filter(Boolean))];
            if (campaignIdsToCheck.length > 0) {
              const { data: userCampaigns } = await supabase
                .from('campaigns')
                .select('id')
                .in('id', campaignIdsToCheck)
                .eq('user_id', userId);
              
              const userCampaignIds = new Set(userCampaigns?.map(c => c.id) || []);
              const userBrandIds = new Set(
                userBrands
                  .filter(b => userCampaignIds.has(b.campaign_id))
                  .map(b => b.id)
              );
              
              filteredDirectPitches = directPitchSequences.filter(s => userBrandIds.has(s.brand_id));
            }
          }
        }

        // Combine both sets
        const emailSequences = [
          ...(campaignSequences || []),
          ...(filteredDirectPitches || []).map(s => ({
            ...s,
            campaigns: null, // No campaign for direct pitches
          })),
        ];

        logStep("Checking threads for user", { 
          userId, 
          campaignThreads: campaignSequences?.length || 0,
          directPitchThreads: filteredDirectPitches?.length || 0,
          totalThreads: emailSequences.length 
        });

        if (!emailSequences || emailSequences.length === 0) continue;

        // Check each thread for new messages
        for (const seq of emailSequences) {
          if (!hasTimeBudget()) {
            stoppedEarly = true;
            logStep("Time budget exceeded during thread processing", {
              userId,
              processedInUser: totalProcessed
            });
            break;
          }

          try {
            // Fetch thread from Gmail
            const threadResponse = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/threads/${seq.gmail_thread_id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Auto-Submitted&metadataHeaders=Precedence&metadataHeaders=Content-Type&metadataHeaders=In-Reply-To&metadataHeaders=References&metadataHeaders=X-Auto-Response-Suppress`,
              {
                headers: {
                  'Authorization': `Bearer ${gmailTokens.access_token}`,
                },
              }
            );

            if (!threadResponse.ok) {
              const errorData = await threadResponse.json();
              logStep("Gmail thread fetch failed", { threadId: seq.gmail_thread_id, error: errorData });
              continue;
            }

            const threadData = await threadResponse.json();
            const messages = threadData.messages || [];

            // Log audit
            await supabase.from('gmail_api_audit_log').insert({
              user_id: userId,
              endpoint: '/gmail/v1/users/me/threads',
              method: 'GET',
              success: true,
            });

            // Find messages that are NOT the original sent email
            for (const message of messages) {
              // Skip our original message
              if (message.id === seq.gmail_message_id) continue;

              const headers = parseHeaders(message.payload);
              const fromHeader = headers['From'] || '';
              const fromEmail = extractEmail(fromHeader);
              const subject = headers['Subject'] || '';

              // Skip if it's from the user's own email (our sent message)
              if (fromEmail.toLowerCase() === provider.email_address.toLowerCase()) continue;

              // Check if we already recorded this reply
              const { data: existingReply } = await supabase
                .from('email_replies')
                .select('id')
                .eq('user_id', userId)
                .eq('gmail_message_id', message.id)
                .maybeSingle();

              if (existingReply) continue; // Already processed

              // Classify the reply
              const classification = classifyReply(headers, fromEmail, subject);

              // Parse received time
              const internalDate = message.internalDate 
                ? new Date(parseInt(message.internalDate)).toISOString()
                : new Date().toISOString();

              // Insert reply record
              const { error: insertError } = await supabase
                .from('email_replies')
                .insert({
                  user_id: userId,
                  email_sequence_id: seq.id,
                  campaign_id: seq.campaign_id,
                  brand_id: seq.brand_id,
                  gmail_message_id: message.id,
                  gmail_thread_id: seq.gmail_thread_id,
                  from_email: fromEmail,
                  received_at: internalDate,
                  snippet: message.snippet || null,
                  classification: classification,
                  raw_headers_json: headers,
                });

              if (insertError) {
                logStep("Error inserting reply", { error: insertError.message });
                continue;
              }

              repliesFound++;
              logStep("Reply detected", { 
                emailSequenceId: seq.id, 
                classification, 
                from: fromEmail 
              });

              // Only run campaign-related operations if campaign_id exists
              if (seq.campaign_id) {
                // Increment campaign.responses for human replies
                if (classification === 'human_reply') {
                  const { data: currentCampaign } = await supabase
                    .from('campaigns')
                    .select('responses')
                    .eq('id', seq.campaign_id)
                    .single();

                  await supabase
                    .from('campaigns')
                    .update({ responses: (currentCampaign?.responses || 0) + 1 })
                    .eq('id', seq.campaign_id);

                  logStep("Incremented campaign responses", { 
                    campaignId: seq.campaign_id, 
                    newCount: (currentCampaign?.responses || 0) + 1 
                  });
                }

                // If human reply, cancel pending follow-ups for this campaign/brand
                if (classification === 'human_reply') {
                  const { data: deletedFollowups } = await supabase
                    .from('email_sequences')
                    .delete()
                    .eq('campaign_id', seq.campaign_id)
                    .eq('brand_id', seq.brand_id)
                    .is('sent_at', null)
                    .gt('sequence_step', 1)
                    .select('id');

                  if (deletedFollowups && deletedFollowups.length > 0) {
                    logStep("Cancelled follow-ups", { 
                      count: deletedFollowups.length, 
                      brandId: seq.brand_id 
                    });
                  }

                  // Update deal status if exists
                  await supabase
                    .from('deals')
                    .update({ 
                      status: 'negotiating',
                      updated_at: new Date().toISOString()
                    })
                    .eq('campaign_id', seq.campaign_id)
                    .eq('brand_id', seq.brand_id);
                }

                // If bounce, also cancel follow-ups
                if (classification === 'bounce') {
                  await supabase
                    .from('email_sequences')
                    .delete()
                    .eq('campaign_id', seq.campaign_id)
                    .eq('brand_id', seq.brand_id)
                    .is('sent_at', null);

                  // Mark deal as lost if it's a bounce
                  await supabase
                    .from('deals')
                    .update({ 
                      status: 'lost',
                      notes: 'Email bounced - invalid address',
                      updated_at: new Date().toISOString()
                    })
                    .eq('campaign_id', seq.campaign_id)
                    .eq('brand_id', seq.brand_id);
                }
              }

              // Update email sequence status (works for both campaign and direct pitches)
              await supabase
                .from('email_sequences')
                .update({ 
                  reply_status: classification,
                  replied_at: classification === 'human_reply' ? internalDate : null
                })
                .eq('id', seq.id);
            }

            totalProcessed++;
          } catch (threadError) {
            logStep("Error processing thread", { 
              threadId: seq.gmail_thread_id, 
              error: threadError instanceof Error ? threadError.message : 'Unknown'
            });
            errors++;
          }
        }

        if (stoppedEarly) break;
      } catch (userError) {
        logStep("Error processing user", { 
          userId: provider.user_id, 
          error: userError instanceof Error ? userError.message : 'Unknown'
        });
        errors++;
      }
    }

    logStep("Reply check complete", { 
      totalProcessed, 
      repliesFound, 
      errors, 
      stoppedEarly,
      elapsedMs: Date.now() - startTime 
    });

    return new Response(
      JSON.stringify({ 
        success: true,
        processed: totalProcessed,
        repliesFound,
        errors,
        stoppedEarly
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logStep("Fatal error", { error: errorMessage });
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});