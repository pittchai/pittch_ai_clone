import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ADMIN-RESET-USER] ${step}${detailsStr}`);
};

interface ResetToggles {
  resetOutreach: boolean;
  resetContacts: boolean;
  resetAiDrafts: boolean;
  resetDealTracker: boolean;
  resetInvoices: boolean;
  resetContent: boolean;
  resetUsageCounters: boolean;
  resetOnboardingState: boolean;
  resetEmailProviders: boolean;
  resetAiRateLimits: boolean;
}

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
    const adminEmail = userData.user?.email;
    if (!adminId) throw new Error("User not authenticated");

    // Check super_admin role (only super_admin can reset user data)
    const { data: hasAdminRole } = await supabaseClient.rpc("has_role", {
      _user_id: adminId,
      _role: "super_admin"
    });

    if (!hasAdminRole) {
      logStep("Access denied - not a super_admin", { adminId });
      return new Response(JSON.stringify({ error: "Access denied. Super Admin role required." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 403,
      });
    }

    logStep("Admin verified", { adminId, adminEmail });

    // Parse request body
    const { userId, confirmationString, toggles, reason } = await req.json() as {
      userId: string;
      confirmationString: string;
      toggles: ResetToggles;
      reason?: string;
    };

    if (!userId) {
      throw new Error("Target user ID is required");
    }

    // Prevent self-reset
    if (userId === adminId) {
      throw new Error("Cannot reset your own account");
    }

    // Fetch target user email from auth.users (always present there)
    logStep("Fetching target user from auth.users");
    const { data: authUserData, error: authUserError } = await supabaseClient.auth.admin.getUserById(userId);

    if (authUserError || !authUserData?.user?.email) {
      logStep("ERROR", { message: "Target user not found in auth.users", error: authUserError?.message });
      throw new Error("Target user not found");
    }

    const targetEmail = authUserData.user.email;
    
    // Get profile name for logging (optional, may not exist)
    const { data: targetProfile } = await supabaseClient
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    // Validate confirmation string
    const expectedConfirmation = `RESET ${targetEmail}`;
    if (confirmationString !== expectedConfirmation) {
      throw new Error(`Invalid confirmation. Expected: "${expectedConfirmation}"`);
    }

    logStep("Confirmation validated", { userId, email: targetEmail });

    // Initialize deleted counts
    const deletedCounts: Record<string, number> = {};

    // Get campaign IDs for child table deletions
    const { data: userCampaigns } = await supabaseClient
      .from("campaigns")
      .select("id")
      .eq("user_id", userId);
    const campaignIds = userCampaigns?.map(c => c.id) || [];

    // Get invoice IDs for reminder deletions
    const { data: userInvoices } = await supabaseClient
      .from("invoices")
      .select("id")
      .eq("user_id", userId);
    const invoiceIds = userInvoices?.map(i => i.id) || [];

    // Get email sequence IDs for click deletions
    let sequenceIds: string[] = [];
    if (campaignIds.length > 0) {
      const { data: sequences } = await supabaseClient
        .from("email_sequences")
        .select("id")
        .in("campaign_id", campaignIds);
      sequenceIds = sequences?.map(s => s.id) || [];
    }

    logStep("Collected IDs", { 
      campaignIds: campaignIds.length, 
      invoiceIds: invoiceIds.length,
      sequenceIds: sequenceIds.length 
    });

    // ========== DELETE OPERATIONS (in correct FK order) ==========

    // 1. Delete email clicks (via sequences via campaigns)
    if (toggles.resetOutreach && sequenceIds.length > 0) {
      const { count } = await supabaseClient
        .from("email_clicks")
        .delete({ count: "exact" })
        .in("email_sequence_id", sequenceIds);
      deletedCounts.emailClicks = count || 0;
      logStep("Deleted email_clicks", { count: deletedCounts.emailClicks });
    }

    // 2. Delete email sequences (via campaigns)
    if (toggles.resetOutreach && campaignIds.length > 0) {
      const { count } = await supabaseClient
        .from("email_sequences")
        .delete({ count: "exact" })
        .in("campaign_id", campaignIds);
      deletedCounts.emailSequences = count || 0;
      logStep("Deleted email_sequences", { count: deletedCounts.emailSequences });
    }

    // 3. Delete campaign pricing (via campaigns)
    if (toggles.resetOutreach && campaignIds.length > 0) {
      const { count } = await supabaseClient
        .from("campaign_pricing")
        .delete({ count: "exact" })
        .in("campaign_id", campaignIds);
      deletedCounts.campaignPricing = count || 0;
      logStep("Deleted campaign_pricing", { count: deletedCounts.campaignPricing });
    }

    // 4. Delete brands (via campaigns)
    if (toggles.resetContacts && campaignIds.length > 0) {
      const { count } = await supabaseClient
        .from("brands")
        .delete({ count: "exact" })
        .in("campaign_id", campaignIds);
      deletedCounts.brands = count || 0;
      logStep("Deleted brands", { count: deletedCounts.brands });
    }

    // 5. Delete pitch documents
    if (toggles.resetAiDrafts) {
      const { count } = await supabaseClient
        .from("pitch_documents")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.pitchDocuments = count || 0;
      logStep("Deleted pitch_documents", { count: deletedCounts.pitchDocuments });
    }

    // 6. Delete invoice reminders (via invoices)
    if (toggles.resetInvoices && invoiceIds.length > 0) {
      const { count } = await supabaseClient
        .from("invoice_reminders")
        .delete({ count: "exact" })
        .in("invoice_id", invoiceIds);
      deletedCounts.invoiceReminders = count || 0;
      logStep("Deleted invoice_reminders", { count: deletedCounts.invoiceReminders });
    }

    // 7. Delete invoices
    if (toggles.resetInvoices) {
      const { count } = await supabaseClient
        .from("invoices")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.invoices = count || 0;
      logStep("Deleted invoices", { count: deletedCounts.invoices });
    }

    // 8. Delete campaigns (parent - after children)
    if (toggles.resetOutreach) {
      const { count } = await supabaseClient
        .from("campaigns")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.campaigns = count || 0;
      logStep("Deleted campaigns", { count: deletedCounts.campaigns });
    }

    // 9. Delete deals
    if (toggles.resetDealTracker) {
      const { count } = await supabaseClient
        .from("deals")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.deals = count || 0;
      logStep("Deleted deals", { count: deletedCounts.deals });
    }

    // 10. Delete content
    if (toggles.resetContent) {
      const { count } = await supabaseClient
        .from("content")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.content = count || 0;
      logStep("Deleted content", { count: deletedCounts.content });
    }

    // 11. Delete millie conversations
    if (toggles.resetAiDrafts) {
      const { count } = await supabaseClient
        .from("millie_conversations")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.millieConversations = count || 0;
      logStep("Deleted millie_conversations", { count: deletedCounts.millieConversations });
    }

    // 12. Delete millie profiles
    if (toggles.resetAiDrafts) {
      const { count } = await supabaseClient
        .from("millie_profiles")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.millieProfiles = count || 0;
      logStep("Deleted millie_profiles", { count: deletedCounts.millieProfiles });
    }

    // 13. Delete AI rate limits
    if (toggles.resetAiRateLimits) {
      const { count } = await supabaseClient
        .from("ai_rate_limits")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.aiRateLimits = count || 0;
      logStep("Deleted ai_rate_limits", { count: deletedCounts.aiRateLimits });
    }

    // 14. Delete email providers (optional)
    if (toggles.resetEmailProviders) {
      const { count } = await supabaseClient
        .from("email_providers")
        .delete({ count: "exact" })
        .eq("user_id", userId);
      deletedCounts.emailProviders = count || 0;
      logStep("Deleted email_providers", { count: deletedCounts.emailProviders });
    }

    // ========== RESET OPERATIONS ==========

    // Reset subscription counters
    if (toggles.resetUsageCounters) {
      const { error: subError } = await supabaseClient
        .from("subscriptions")
        .update({
          contacts_used: 0,
          emails_used: 0,
          ai_credits_used: 0
        })
        .eq("user_id", userId);
      
      if (subError) {
        logStep("Warning: Failed to reset subscription counters", { error: subError.message });
      } else {
        logStep("Reset subscription counters");
      }
    }

    // Reset onboarding state
    if (toggles.resetOnboardingState) {
      const { error: profileError } = await supabaseClient
        .from("profiles")
        .update({
          onboarding_completed: false,
          onboarding_step: 0
        })
        .eq("id", userId);
      
      if (profileError) {
        logStep("Warning: Failed to reset onboarding state", { error: profileError.message });
      } else {
        logStep("Reset onboarding state");
      }
    }

    // ========== AUDIT LOG ==========

    const { data: auditLog, error: auditError } = await supabaseClient
      .from("admin_actions")
      .insert({
        action_type: "USER_RESET",
        admin_user_id: adminId,
        target_user_id: userId,
        target_user_email: targetEmail,
        details: {
          target_user_name: targetProfile?.full_name || "Unknown",
          admin_email: adminEmail
        },
        deleted_counts: deletedCounts,
        toggles_used: toggles,
        reason: reason || null
      })
      .select("id, created_at")
      .single();

    if (auditError) {
      logStep("Warning: Failed to create audit log", { error: auditError.message });
    } else {
      logStep("Audit log created", { auditLogId: auditLog?.id });
    }

    const result = {
      success: true,
      message: `Successfully reset data for ${targetEmail}`,
      deletedCounts,
      auditLogId: auditLog?.id,
      timestamp: auditLog?.created_at || new Date().toISOString()
    };

    logStep("Reset completed", result);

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
