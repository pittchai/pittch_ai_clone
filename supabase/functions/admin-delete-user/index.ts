import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get the user from the auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: adminUser }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !adminUser) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if user is super_admin (only super_admin can delete users)
    const { data: isSuperAdmin, error: roleError } = await supabaseAdmin.rpc("has_role", {
      _user_id: adminUser.id,
      _role: "super_admin",
    });

    if (roleError || !isSuperAdmin) {
      console.log("Super admin check failed:", roleError);
      return new Response(JSON.stringify({ error: "Forbidden - Super Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse request body
    const { userId } = await req.json();

    if (!userId) {
      return new Response(JSON.stringify({ error: "userId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Prevent self-deletion
    if (userId === adminUser.id) {
      return new Response(JSON.stringify({ error: "Cannot delete your own account" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Admin ${adminUser.email} deleting user ${userId}`);

    // Delete in the correct order to respect foreign key constraints
    // Using service role key bypasses RLS

    // 1. Get invoices first, then delete invoice_reminders
    const { data: invoices } = await supabaseAdmin
      .from("invoices")
      .select("id")
      .eq("user_id", userId);
    
    const invoiceIds = invoices?.map(i => i.id) || [];
    
    if (invoiceIds.length > 0) {
      const { error: reminderError } = await supabaseAdmin
        .from("invoice_reminders")
        .delete()
        .in("invoice_id", invoiceIds);
      if (reminderError) console.log("Error deleting invoice_reminders:", reminderError.message);
    }

    // 2. Delete email_clicks (via email_sequences via campaigns)
    // First get campaign IDs
    const { data: campaigns } = await supabaseAdmin
      .from("campaigns")
      .select("id")
      .eq("user_id", userId);
    
    const campaignIds = campaigns?.map(c => c.id) || [];
    
    if (campaignIds.length > 0) {
      // Get email_sequence IDs
      const { data: sequences } = await supabaseAdmin
        .from("email_sequences")
        .select("id")
        .in("campaign_id", campaignIds);
      
      const sequenceIds = sequences?.map(s => s.id) || [];
      
      if (sequenceIds.length > 0) {
        const { error: clicksError } = await supabaseAdmin
          .from("email_clicks")
          .delete()
          .in("email_sequence_id", sequenceIds);
        if (clicksError) console.log("Error deleting email_clicks:", clicksError.message);
      }

      // 3. Delete email_sequences
      const { error: seqError } = await supabaseAdmin
        .from("email_sequences")
        .delete()
        .in("campaign_id", campaignIds);
      if (seqError) console.log("Error deleting email_sequences:", seqError.message);

      // 4. Delete campaign_pricing
      const { error: pricingError } = await supabaseAdmin
        .from("campaign_pricing")
        .delete()
        .in("campaign_id", campaignIds);
      if (pricingError) console.log("Error deleting campaign_pricing:", pricingError.message);

      // 5. Delete brands
      const { error: brandsError } = await supabaseAdmin
        .from("brands")
        .delete()
        .in("campaign_id", campaignIds);
      if (brandsError) console.log("Error deleting brands:", brandsError.message);
    }

    // 6. Delete invoices
    const { error: invoicesError } = await supabaseAdmin
      .from("invoices")
      .delete()
      .eq("user_id", userId);
    if (invoicesError) console.log("Error deleting invoices:", invoicesError.message);

    // 7. Delete campaigns
    const { error: campaignsError } = await supabaseAdmin
      .from("campaigns")
      .delete()
      .eq("user_id", userId);
    if (campaignsError) console.log("Error deleting campaigns:", campaignsError.message);

    // 8. Delete deals
    const { error: dealsError } = await supabaseAdmin
      .from("deals")
      .delete()
      .eq("user_id", userId);
    if (dealsError) console.log("Error deleting deals:", dealsError.message);

    // 9. Delete content
    const { error: contentError } = await supabaseAdmin
      .from("content")
      .delete()
      .eq("user_id", userId);
    if (contentError) console.log("Error deleting content:", contentError.message);

    // 10. Delete pitch_documents
    const { error: pitchError } = await supabaseAdmin
      .from("pitch_documents")
      .delete()
      .eq("user_id", userId);
    if (pitchError) console.log("Error deleting pitch_documents:", pitchError.message);

    // 11. Delete millie_conversations
    const { error: convError } = await supabaseAdmin
      .from("millie_conversations")
      .delete()
      .eq("user_id", userId);
    if (convError) console.log("Error deleting millie_conversations:", convError.message);

    // 12. Delete millie_profiles
    const { error: millieProfileError } = await supabaseAdmin
      .from("millie_profiles")
      .delete()
      .eq("user_id", userId);
    if (millieProfileError) console.log("Error deleting millie_profiles:", millieProfileError.message);

    // 13. Delete email_providers
    const { error: emailProvError } = await supabaseAdmin
      .from("email_providers")
      .delete()
      .eq("user_id", userId);
    if (emailProvError) console.log("Error deleting email_providers:", emailProvError.message);

    // 14. Delete subscriptions
    const { error: subsError } = await supabaseAdmin
      .from("subscriptions")
      .delete()
      .eq("user_id", userId);
    if (subsError) console.log("Error deleting subscriptions:", subsError.message);

    // 15. Delete user_roles
    const { error: rolesError } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);
    if (rolesError) console.log("Error deleting user_roles:", rolesError.message);

    // 16. Delete ai_rate_limits
    const { error: rateLimitError } = await supabaseAdmin
      .from("ai_rate_limits")
      .delete()
      .eq("user_id", userId);
    if (rateLimitError) console.log("Error deleting ai_rate_limits:", rateLimitError.message);

    // 17. Delete promo_code_redemptions
    const { error: promoError } = await supabaseAdmin
      .from("promo_code_redemptions")
      .delete()
      .eq("user_id", userId);
    if (promoError) console.log("Error deleting promo_code_redemptions:", promoError.message);

    // 18. Delete profile (uses id instead of user_id)
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", userId);
    if (profileError) console.log("Error deleting profile:", profileError.message);

    // Get target user info before deletion for audit log
    const { data: targetUserData } = await supabaseAdmin.auth.admin.getUserById(userId);
    const targetEmail = targetUserData?.user?.email || 'Unknown';

    // 19. Finally, delete from auth.users
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    
    if (authDeleteError) {
      console.error("Error deleting auth user:", authDeleteError);
      return new Response(JSON.stringify({ 
        error: "Failed to delete user from auth system",
        details: authDeleteError.message 
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log the deletion to admin_actions audit table
    const { error: auditError } = await supabaseAdmin
      .from("admin_actions")
      .insert({
        action_type: "USER_DELETED",
        admin_user_id: adminUser.id,
        target_user_id: userId,
        target_user_email: targetEmail,
        details: {
          admin_email: adminUser.email,
          deleted_at: new Date().toISOString(),
        },
        deleted_counts: {
          campaigns: campaignIds.length,
          invoices: invoiceIds.length,
        },
      });

    if (auditError) {
      console.error("Error logging to audit:", auditError);
      // Don't fail the request, just log the error
    }

    console.log(`Successfully deleted user ${userId}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "User and all associated data deleted successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error in admin-delete-user:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
