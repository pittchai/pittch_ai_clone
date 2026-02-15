import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { Resend } from 'https://esm.sh/resend@4.0.0';
import { getGmailTokens, sendViaGmail, generateRfcMessageId } from '../_shared/gmail-sender.ts';
import { generateUnsubscribeFooter, generateUnsubscribeLink, getUnsubscribedEmails } from '../_shared/unsubscribe-utils.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Process emails in batches to avoid timeouts
const BATCH_SIZE = 15;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY not configured');
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Verify user token
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !userData.user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authenticatedUserId = userData.user.id;

    const { campaignId, brandIds, offset = 0, batchSize = BATCH_SIZE, dryRun = false } = await req.json();
    
    console.log(`[BATCH] Processing campaign ${campaignId}, offset: ${offset}, batchSize: ${batchSize}, brandIds count: ${brandIds?.length || 'all'}, dryRun: ${dryRun}`);
    
    const resend = new Resend(RESEND_API_KEY);
    
    // Check if user has Gmail connected - REQUIRED for sending emails
    const gmailTokens = await getGmailTokens(supabase, authenticatedUserId);
    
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
    
    console.log(`[BATCH] Email sending via Gmail (${gmailTokens.email_address})`);

    // Get campaign details
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', campaignId)
      .single();

    if (campaignError || !campaign) {
      throw new Error('Campaign not found');
    }

    // Verify user owns this campaign
    if (campaign.user_id !== authenticatedUserId) {
      console.error('Access denied: user does not own campaign');
      return new Response(
        JSON.stringify({ error: 'Access denied' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!campaign.email_subject || !campaign.email_body) {
      throw new Error('Campaign email template not configured');
    }

    // Check subscription limits
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', campaign.user_id)
      .single();

    if (subError || !subscription) {
      console.error('Subscription fetch error:', subError);
      throw new Error('Could not verify subscription');
    }

    // SECURITY: Verify user has active subscription
    if (subscription.access_status !== 'active') {
      console.log(`Access denied for user ${authenticatedUserId}: access_status=${subscription.access_status}`);
      return new Response(
        JSON.stringify({ 
          error: 'Active subscription required', 
          code: 'NO_ACTIVE_SUBSCRIPTION',
          message: 'You need an active subscription to send emails. Please subscribe to continue.'
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const plan = subscription?.plan || 'free';

    // Check if user can send emails (must have active subscription or trial)
    if (plan === 'free' && !subscription?.is_trial) {
      return new Response(
        JSON.stringify({ 
          error: 'Subscription required', 
          code: 'SUBSCRIPTION_REQUIRED',
          message: 'Please upgrade to Growth or Pro plan to send emails.' 
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ========== DAILY EMAIL LIMIT CHECK (100/day for Growth & Pro) ==========
    const dailyLimit = subscription?.emails_daily_limit || 100;
    let emailsDailyUsed = subscription?.emails_daily_used || 0;
    let emailsDailyResetAt = subscription?.emails_daily_reset_at ? new Date(subscription.emails_daily_reset_at) : null;
    
    // Smart reset: If reset_at is in the past, reset the counter
    const now = new Date();
    if (emailsDailyResetAt && now >= emailsDailyResetAt) {
      console.log(`[BATCH] Daily limit reset triggered (was ${emailsDailyUsed}, reset_at: ${emailsDailyResetAt})`);
      emailsDailyUsed = 0;
      // Set next reset to midnight UTC tomorrow
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      const { error: resetError } = await supabase
        .from('subscriptions')
        .update({ 
          emails_daily_used: 0,
          emails_daily_reset_at: tomorrow.toISOString()
        })
        .eq('user_id', authenticatedUserId);
      
      if (resetError) {
        console.error(`[BATCH] CRITICAL: Failed to reset daily counter:`, resetError);
      } else {
        console.log(`[BATCH] Daily counter reset confirmed. New reset_at: ${tomorrow.toISOString()}`);
      }
      
      // Re-read to confirm the reset persisted
      const { data: verifyReset } = await supabase
        .from('subscriptions')
        .select('emails_daily_used, emails_daily_reset_at')
        .eq('user_id', authenticatedUserId)
        .single();
      
      if (verifyReset) {
        console.log(`[BATCH] Verified after reset: daily_used=${verifyReset.emails_daily_used}, reset_at=${verifyReset.emails_daily_reset_at}`);
        emailsDailyUsed = verifyReset.emails_daily_used || 0;
      }
      
      emailsDailyResetAt = tomorrow;
    } else if (!emailsDailyResetAt) {
      // Initialize reset_at if not set
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      await supabase
        .from('subscriptions')
        .update({ emails_daily_reset_at: tomorrow.toISOString() })
        .eq('user_id', authenticatedUserId);
      
      emailsDailyResetAt = tomorrow;
    }
    
    const dailyRemaining = Math.max(0, dailyLimit - emailsDailyUsed);
    console.log(`[BATCH] Daily email quota: ${emailsDailyUsed}/${dailyLimit} used, ${dailyRemaining} remaining`);
    
    // If no daily quota left, return error
    if (dailyRemaining <= 0) {
      const resetTime = emailsDailyResetAt ? emailsDailyResetAt.toISOString() : 'midnight UTC';
      return new Response(
        JSON.stringify({ 
          error: 'Daily sending limit reached', 
          code: 'DAILY_LIMIT_REACHED',
          message: `You've reached your daily email limit (${dailyLimit}/day). Your limit resets at ${resetTime}. Try again tomorrow!`,
          dailyUsed: emailsDailyUsed,
          dailyLimit,
          resetAt: resetTime
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[BATCH] User plan: ${plan}, is_trial: ${subscription?.is_trial}, daily: ${emailsDailyUsed}/${dailyLimit}`);

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', campaign.user_id)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // Get user's portfolio for link inclusion
    let portfolioUrl: string | null = null;
    if (campaign.include_portfolio_link !== false) {
      // Check if using external portfolio
      if (campaign.use_external_portfolio && campaign.external_portfolio_url) {
        portfolioUrl = campaign.external_portfolio_url;
        console.log('[BATCH] External portfolio link will be included:', portfolioUrl);
      } else {
        // Use Pittch portfolio
        const { data: portfolio } = await supabase
          .from('creator_portfolios')
          .select('slug, is_published')
          .eq('user_id', authenticatedUserId)
          .single();

        if (portfolio?.is_published && portfolio?.slug) {
          portfolioUrl = `https://pittch.ai/portfolio/${portfolio.slug}`;
          console.log('[BATCH] Pittch portfolio link will be included:', portfolioUrl);
        } else {
          console.log('[BATCH] No published portfolio found, skipping link');
        }
      }
    } else {
      console.log('[BATCH] Portfolio link disabled for this campaign');
    }

    // Get brands for this campaign
    let brandsQuery = supabase
      .from('brands')
      .select('*')
      .eq('campaign_id', campaignId);

    // If specific brandIds provided, filter to only those
    if (brandIds && brandIds.length > 0) {
      brandsQuery = brandsQuery.in('id', brandIds);
    }

    const { data: brands, error: brandsError } = await brandsQuery;

    if (brandsError || !brands || brands.length === 0) {
      throw new Error('No brands found for this campaign');
    }

    // Query for already-sent brands (for informational purposes only - no longer filtering)
    const { data: alreadySentRecords } = await supabase
      .from('email_sequences')
      .select('brand_id')
      .eq('campaign_id', campaignId)
      .eq('sequence_step', 1)
      .not('sent_at', 'is', null);

    const alreadySentBrandIds = new Set((alreadySentRecords || []).map(r => r.brand_id));
    
    // Count how many of the selected brands have been previously emailed (for warning purposes)
    const duplicateBrandsCount = brands.filter(b => alreadySentBrandIds.has(b.id)).length;

    console.log(`[BATCH] Total brands: ${brands.length}, Previously emailed: ${duplicateBrandsCount} (allowing duplicate sends)`);

    // Take the next batch from ALL selected brands (no duplicate filtering, no quota limits)
    const brandsInBatch = brands.slice(offset, offset + batchSize);
    const hasMore = brands.length > offset + batchSize;
    const brandsToEmail = brandsInBatch; // No quota limiting - unlocked brands can be emailed unlimited times

    console.log(`[BATCH] Processing batch: ${brandsToEmail.length} brands (offset: ${offset}, hasMore: ${hasMore})`);

    // Parse engagement metrics if included
    let engagementMetrics = null;
    if (campaign.include_engagement_metrics && campaign.engagement_metrics) {
      try {
        engagementMetrics = typeof campaign.engagement_metrics === 'string' 
          ? JSON.parse(campaign.engagement_metrics) 
          : campaign.engagement_metrics;
      } catch {}
    }

    // Get unsubscribed emails for this user
    const unsubscribedEmails = await getUnsubscribedEmails(supabase, authenticatedUserId);
    console.log(`[BATCH] Found ${unsubscribedEmails.size} unsubscribed emails for user`);

    // Generate email signature
    const generateSignature = (profile: any) => {
      // Check if user has custom signature enabled
      if (profile.use_custom_signature && profile.email_signature) {
        return `<br><br>${profile.email_signature}`;
      }
      
      // Auto-generate signature from profile
      const lines: string[] = [];
      lines.push('<br><br><div style="border-top: 1px solid #e5e5e5; padding-top: 12px; margin-top: 12px;">');
      
      if (profile.full_name) {
        lines.push(`<strong>${profile.full_name}</strong><br>`);
      }
      
      if (profile.email) {
        lines.push(`<a href="mailto:${profile.email}" style="color: #6366f1; text-decoration: none;">${profile.email}</a><br>`);
      }
      
      const socialLinks: string[] = [];
      if (profile.social_instagram) {
        const handle = profile.social_instagram.replace('@', '');
        socialLinks.push(`<a href="https://instagram.com/${handle}" style="color: #6366f1; text-decoration: none;">Instagram</a>`);
      }
      if (profile.social_tiktok) {
        const handle = profile.social_tiktok.replace('@', '');
        socialLinks.push(`<a href="https://tiktok.com/@${handle}" style="color: #6366f1; text-decoration: none;">TikTok</a>`);
      }
      if (profile.social_youtube) {
        // Check if it's a full URL or just a channel name
        const youtubeUrl = profile.social_youtube.startsWith('http') 
          ? profile.social_youtube 
          : `https://youtube.com/@${profile.social_youtube}`;
        socialLinks.push(`<a href="${youtubeUrl}" style="color: #6366f1; text-decoration: none;">YouTube</a>`);
      }
      
      if (socialLinks.length > 0) {
        lines.push(`<br><span style="font-size: 12px;">${socialLinks.join(' | ')}</span>`);
      }
      
      lines.push('</div>');
      
      return lines.join('');
    };
    
    const emailSignature = generateSignature(profile);
    console.log(`[BATCH] Generated email signature (custom: ${profile.use_custom_signature || false})`);

    let successCount = 0;
    let errorCount = 0;
    let unsubscribedCount = 0;

    // Send email to each brand in this batch
    for (const brand of brandsToEmail) {
      if (!brand.decision_maker_email) {
        console.log(`[BATCH] Skipping ${brand.name} - no email`);
        errorCount++;
        continue;
      }

      // Check if recipient has unsubscribed
      if (unsubscribedEmails.has(brand.decision_maker_email.toLowerCase())) {
        console.log(`[BATCH] Skipping ${brand.name} - recipient unsubscribed`);
        unsubscribedCount++;
        continue;
      }

      try {
        // Replace merge tags in email
        let personalizedSubject = campaign.email_subject
          .replace(/\{\{creator_name\}\}/g, profile.full_name || 'Creator')
          .replace(/\{\{brand_name\}\}/g, brand.name);

        let personalizedBody = campaign.email_body
          .replace(/\{\{creator_name\}\}/g, profile.full_name || 'Creator')
          .replace(/\{\{brand_name\}\}/g, brand.name)
          .replace(/\{\{decision_maker\}\}/g, brand.decision_maker_name ? brand.decision_maker_name.split(' ')[0] : 'there')
          .replace(/\{\{decision_maker_title\}\}/g, brand.decision_maker_title || '')
          .replace(/\{\{your_name\}\}/g, profile.full_name || 'Creator')
          .replace(/\{\{category\}\}/g, campaign.category);

        // Replace engagement metrics merge tags if included
        if (engagementMetrics) {
          personalizedBody = personalizedBody
            .replace(/\{\{total_views\}\}/g, engagementMetrics.totalViews?.toLocaleString() || '0')
            .replace(/\{\{avg_engagement\}\}/g, `${engagementMetrics.avgEngagement || 0}%`)
            .replace(/\{\{brands_worked_with\}\}/g, engagementMetrics.brandsWorkedWith?.toString() || '0')
            .replace(/\{\{content_pieces\}\}/g, engagementMetrics.contentPieces?.toString() || '0');
        }

        // Generate RFC Message-ID for reply tracking
        const rfcMessageId = generateRfcMessageId();

        // Create email sequence record FIRST to get the ID for tracking
        const { data: emailSequence, error: seqError } = await supabase
          .from('email_sequences')
          .insert({
            campaign_id: campaignId,
            brand_id: brand.id,
            sequence_step: 1,
            subject: personalizedSubject,
            body: personalizedBody,
            sent_at: new Date().toISOString(),
            rfc_message_id: rfcMessageId,
            reply_status: 'sent',
          })
          .select('id')
          .single();

        if (seqError || !emailSequence) {
          console.error(`[BATCH] Failed to create email sequence for ${brand.name}:`, seqError);
          errorCount++;
          continue;
        }

        const emailSequenceId = emailSequence.id;
        
        // Build tracking URLs
        const trackingBaseUrl = `${SUPABASE_URL}/functions/v1`;
        const openTrackingPixel = `<img src="${trackingBaseUrl}/track-email-open?id=${emailSequenceId}" width="1" height="1" style="display:none;" alt="" />`;
        
        // Wrap links in email body for click tracking
        let trackedBody = personalizedBody;
        const linkRegex = /<a\s+([^>]*href=["'])(https?:\/\/[^"']+)(["'][^>]*)>/gi;
        trackedBody = trackedBody.replace(linkRegex, (_match: string, prefix: string, url: string, suffix: string) => {
          const trackingUrl = `${trackingBaseUrl}/track-email-click?id=${emailSequenceId}&url=${encodeURIComponent(url)}`;
          return `<a ${prefix}${trackingUrl}${suffix}>`;
        });
        
        // Also wrap plain text URLs that aren't already in anchor tags
        const plainUrlRegex = /(?<!href=["'])(https?:\/\/[^\s<>"]+)(?![^<]*<\/a>)/gi;
        trackedBody = trackedBody.replace(plainUrlRegex, (url: string) => {
          const trackingUrl = `${trackingBaseUrl}/track-email-click?id=${emailSequenceId}&url=${encodeURIComponent(url)}`;
          return `<a href="${trackingUrl}">${url}</a>`;
        });
        
        // Generate unsubscribe footer and link
        const unsubscribeLink = await generateUnsubscribeLink(
          brand.decision_maker_email,
          authenticatedUserId,
          campaignId
        );
        const unsubscribeFooter = await generateUnsubscribeFooter(
          brand.decision_maker_email,
          authenticatedUserId,
          campaignId
        );
        
        // Portfolio link is now included naturally in the AI-generated email body
        // No longer auto-appending a separate portfolio block
        
        // Build email HTML with signature, tracking pixel and unsubscribe footer
        const emailHtml = trackedBody.replace(/\n/g, '<br>') + emailSignature + unsubscribeFooter + openTrackingPixel;

        // Send email via Gmail API (or simulate in dry run mode)
        let emailSuccess = false;
        let emailResultId: string | undefined;
        let gmailThreadId: string | undefined;
        
        if (dryRun) {
          // DRY RUN MODE: Simulate success without sending
          console.log(`[DRY RUN] Would send email to ${brand.name} (${brand.decision_maker_email})`);
          console.log(`[DRY RUN] Subject: ${personalizedSubject}`);
          emailSuccess = true;
          emailResultId = `dry-run-${Date.now()}-${brand.id}`;
          gmailThreadId = `dry-run-thread-${brand.id}`;
        } else {
          // PRODUCTION: Actually send via Gmail
          console.log(`[BATCH] Sending email to ${brand.name} (${brand.decision_maker_email})`);
          
          const gmailResult = await sendViaGmail(
            gmailTokens.access_token,
            gmailTokens.email_address,
            {
              to: brand.decision_maker_email,
              subject: personalizedSubject,
              html: emailHtml,
              campaignId: campaignId,
              brandId: brand.id,
              rfcMessageId: rfcMessageId,
              unsubscribeUrl: unsubscribeLink,
            }
          );
          
          if (gmailResult.success) {
            emailSuccess = true;
            emailResultId = gmailResult.messageId;
            gmailThreadId = gmailResult.threadId;
            console.log(`[BATCH] Email sent via Gmail to ${brand.name}:`, gmailResult.messageId, 'thread:', gmailResult.threadId);
          } else {
            console.error(`[BATCH] Gmail send failed for ${brand.name}:`, gmailResult.error);
            
            // Check for OAuth scope errors - require Gmail re-authorization
            if (gmailResult.error?.includes('insufficient authentication scopes') || 
                gmailResult.error?.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
                gmailResult.error?.includes('Request had insufficient authentication scopes')) {
              // Delete the sequence record and return early with scope error
              await supabase.from('email_sequences').delete().eq('id', emailSequenceId);
              return new Response(
                JSON.stringify({ 
                  error: 'Gmail needs to be reconnected with send permissions',
                  code: 'GMAIL_SCOPE_ERROR',
                  requiresReauthorization: true,
                  message: 'Your Gmail connection is missing send permissions. Please go to Settings, disconnect Gmail, and reconnect it to grant the required permissions.' 
                }),
                { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          }
        }

        // Update email sequence with Gmail IDs
        if (emailSuccess && (emailResultId || gmailThreadId)) {
          await supabase
            .from('email_sequences')
            .update({
              gmail_message_id: emailResultId,
              gmail_thread_id: gmailThreadId,
            })
            .eq('id', emailSequenceId);
        }

        if (!emailSuccess) {
          // Delete the sequence record since email failed
          await supabase.from('email_sequences').delete().eq('id', emailSequenceId);
          errorCount++;
          continue;
        }

        // Create or update deal record
        const { data: existingDeal } = await supabase
          .from('deals')
          .select('id')
          .eq('brand_id', brand.id)
          .eq('campaign_id', campaignId)
          .maybeSingle();

        if (!existingDeal) {
          await supabase.from('deals').insert({
            user_id: campaign.user_id,
            brand_id: brand.id,
            brand_name: brand.name,
            campaign_id: campaignId,
            status: 'contacted',
            amount: campaign.deal_min_value,
          });
        } else {
          // Update status if it was just a lead
          await supabase
            .from('deals')
            .update({ 
              status: 'contacted',
              updated_at: new Date().toISOString()
            })
            .eq('id', existingDeal.id)
            .eq('status', 'lead');
        }

        successCount++;
      } catch (error) {
        console.error(`[BATCH] Error sending to ${brand.name}:`, error);
        errorCount++;
      }
    }

    // Update campaign stats and increment daily email usage
    await supabase
      .from('campaigns')
      .update({ 
        emails_sent: (campaign.emails_sent || 0) + successCount,
        updated_at: new Date().toISOString()
      })
      .eq('id', campaignId);
    
    // Increment daily email usage counter (for Google sending limits)
    if (successCount > 0) {
      await supabase
        .from('subscriptions')
        .update({ 
          emails_daily_used: emailsDailyUsed + successCount
        })
        .eq('user_id', authenticatedUserId);
      
      console.log(`[BATCH] Updated daily email usage: ${emailsDailyUsed} -> ${emailsDailyUsed + successCount}`);
    }

    console.log(`[BATCH] Batch complete. Sent: ${successCount}, Failed: ${errorCount}, Unsubscribed: ${unsubscribedCount}, HasMore: ${hasMore}, NextOffset: ${hasMore ? offset + batchSize : null}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        sent: successCount, 
        failed: errorCount,
        unsubscribed: unsubscribedCount,
        total: brands.length,
        duplicateBrands: duplicateBrandsCount,
        processed: offset + brandsToEmail.length,
        hasMore,
        nextOffset: hasMore ? offset + batchSize : null,
        attachmentIncluded: false,
        sentVia: dryRun ? 'dry-run' : 'gmail',
        dryRun
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[BATCH] Error in send-pitch-emails:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});