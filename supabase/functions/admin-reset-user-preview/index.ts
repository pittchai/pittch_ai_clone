import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ADMIN-RESET-PREVIEW] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Verify admin authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header provided");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const adminId = userData.user?.id;
    if (!adminId) throw new Error("User not authenticated");

    // Check admin role
    const { data: hasAdminRole } = await supabaseClient.rpc("has_role", {
      _user_id: adminId,
      _role: "admin"
    });

    if (!hasAdminRole) {
      logStep("Access denied - not an admin", { adminId });
      return new Response(JSON.stringify({ error: "Access denied. Admin role required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    logStep("Admin verified", { adminId });

    // Get target user ID from request
    const { userId } = await req.json();
    if (!userId) {
      throw new Error("Target user ID is required");
    }

    logStep("Fetching preview for user", { userId });

    // Fetch user email from auth.users (always present there)
    logStep("Fetching user from auth.users");
    const { data: authUserData, error: authUserError } = await supabaseClient.auth.admin.getUserById(userId);

    if (authUserError || !authUserData?.user) {
      logStep("ERROR fetching auth user", { error: authUserError?.message });
      throw new Error("User not found");
    }

    const userEmail = authUserData.user.email;

    // Fetch user info from profiles (may not exist or have all fields)
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("full_name, last_sign_in_at")
      .eq("id", userId)
      .maybeSingle();

    // Fetch subscription info
    const { data: subscription } = await supabaseClient
      .from("subscriptions")
      .select("plan, access_status, is_trial, trial_ends_at, contacts_used, contacts_limit, emails_used, emails_limit, ai_credits_used, ai_credits_limit")
      .eq("user_id", userId)
      .maybeSingle();

    // Count records in each table
    // Campaigns
    const { count: campaignsCount } = await supabaseClient
      .from("campaigns")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Get campaign IDs for child table counts
    const { data: userCampaigns } = await supabaseClient
      .from("campaigns")
      .select("id")
      .eq("user_id", userId);
    const campaignIds = userCampaigns?.map(c => c.id) || [];

    // Brands (via campaigns)
    let brandsCount = 0;
    if (campaignIds.length > 0) {
      const { count } = await supabaseClient
        .from("brands")
        .select("*", { count: "exact", head: true })
        .in("campaign_id", campaignIds);
      brandsCount = count || 0;
    }

    // Email sequences (via campaigns)
    let emailSequencesCount = 0;
    let sequenceIds: string[] = [];
    if (campaignIds.length > 0) {
      const { data: sequences, count } = await supabaseClient
        .from("email_sequences")
        .select("id", { count: "exact" })
        .in("campaign_id", campaignIds);
      emailSequencesCount = count || 0;
      sequenceIds = sequences?.map(s => s.id) || [];
    }

    // Email clicks (via sequences)
    let emailClicksCount = 0;
    if (sequenceIds.length > 0) {
      const { count } = await supabaseClient
        .from("email_clicks")
        .select("*", { count: "exact", head: true })
        .in("email_sequence_id", sequenceIds);
      emailClicksCount = count || 0;
    }

    // Campaign pricing (via campaigns)
    let campaignPricingCount = 0;
    if (campaignIds.length > 0) {
      const { count } = await supabaseClient
        .from("campaign_pricing")
        .select("*", { count: "exact", head: true })
        .in("campaign_id", campaignIds);
      campaignPricingCount = count || 0;
    }

    // Pitch documents
    const { count: pitchDocumentsCount } = await supabaseClient
      .from("pitch_documents")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Invoices
    const { data: userInvoices } = await supabaseClient
      .from("invoices")
      .select("id")
      .eq("user_id", userId);
    const invoiceIds = userInvoices?.map(i => i.id) || [];
    const invoicesCount = invoiceIds.length;

    // Invoice reminders (via invoices)
    let invoiceRemindersCount = 0;
    if (invoiceIds.length > 0) {
      const { count } = await supabaseClient
        .from("invoice_reminders")
        .select("*", { count: "exact", head: true })
        .in("invoice_id", invoiceIds);
      invoiceRemindersCount = count || 0;
    }

    // Deals
    const { count: dealsCount } = await supabaseClient
      .from("deals")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Content
    const { count: contentCount } = await supabaseClient
      .from("content")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Millie conversations
    const { count: millieConversationsCount } = await supabaseClient
      .from("millie_conversations")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Millie profiles
    const { count: millieProfilesCount } = await supabaseClient
      .from("millie_profiles")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // AI rate limits
    const { count: aiRateLimitsCount } = await supabaseClient
      .from("ai_rate_limits")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    // Email providers
    const { count: emailProvidersCount } = await supabaseClient
      .from("email_providers")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    const result = {
      campaigns: campaignsCount || 0,
      brands: brandsCount,
      emailSequences: emailSequencesCount,
      emailClicks: emailClicksCount,
      campaignPricing: campaignPricingCount,
      pitchDocuments: pitchDocumentsCount || 0,
      invoices: invoicesCount,
      invoiceReminders: invoiceRemindersCount,
      deals: dealsCount || 0,
      content: contentCount || 0,
      millieConversations: millieConversationsCount || 0,
      millieProfiles: millieProfilesCount || 0,
      aiRateLimits: aiRateLimitsCount || 0,
      emailProviders: emailProvidersCount || 0,
      userInfo: {
        userId,
        email: userEmail || "Unknown",
        fullName: profile?.full_name || "Unknown",
        plan: subscription?.plan || "free",
        accessStatus: subscription?.access_status || "unknown",
        isTrial: subscription?.is_trial || false,
        trialEndsAt: subscription?.trial_ends_at,
        contactsUsed: subscription?.contacts_used || 0,
        contactsLimit: subscription?.contacts_limit || 0,
        emailsUsed: subscription?.emails_used || 0,
        emailsLimit: subscription?.emails_limit || 0,
        aiCreditsUsed: subscription?.ai_credits_used || 0,
        aiCreditsLimit: subscription?.ai_credits_limit || 0,
        lastActivity: profile?.last_sign_in_at,
      }
    };

    logStep("Preview generated", result);

    return new Response(JSON.stringify(result), {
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
