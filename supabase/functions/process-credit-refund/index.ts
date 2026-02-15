import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: { headers: { Authorization: authHeader } },
      }
    );

    // Verify the user is an admin
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    // Check admin role
    const { data: isAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });

    const { data: isSuperAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: user.id,
      _role: "super_admin",
    });

    if (!isAdmin && !isSuperAdmin) {
      throw new Error("Unauthorized - admin access required");
    }

    const { requestId, action, adminNotes } = await req.json();

    if (!requestId || !action) {
      throw new Error("Missing required fields: requestId and action");
    }

    if (action !== "approve" && action !== "deny") {
      throw new Error("Invalid action. Must be 'approve' or 'deny'");
    }

    // Use service role client for database operations
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Fetch the refund request
    const { data: request, error: fetchError } = await serviceClient
      .from("email_credit_refund_requests")
      .select("*")
      .eq("id", requestId)
      .single();

    if (fetchError || !request) {
      throw new Error("Refund request not found");
    }

    if (request.status !== "pending") {
      throw new Error(`Request already ${request.status}`);
    }

    if (action === "approve") {
      // Get user's current subscription
      const { data: subscription, error: subError } = await serviceClient
        .from("subscriptions")
        .select("id, unlocks_used")
        .eq("user_id", request.user_id)
        .single();

      if (subError || !subscription) {
        throw new Error("User subscription not found");
      }

      // Decrement unlocks_used (restore the credit)
      const newUnlocksUsed = Math.max(0, (subscription.unlocks_used || 0) - 1);

      const { error: updateSubError } = await serviceClient
        .from("subscriptions")
        .update({ unlocks_used: newUnlocksUsed })
        .eq("id", subscription.id);

      if (updateSubError) {
        throw new Error("Failed to restore credit: " + updateSubError.message);
      }
    }

    // Update the refund request status
    const { error: updateError } = await serviceClient
      .from("email_credit_refund_requests")
      .update({
        status: action === "approve" ? "approved" : "denied",
        admin_notes: adminNotes || null,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", requestId);

    if (updateError) {
      throw new Error("Failed to update request: " + updateError.message);
    }

    // Fetch user's email from profiles table
    const { data: userProfile, error: profileError } = await serviceClient
      .from("profiles")
      .select("email, full_name")
      .eq("id", request.user_id)
      .single();

    if (profileError) {
      console.error("Failed to fetch user profile for email notification:", profileError);
    }

    // Send email notification to user
    if (userProfile?.email) {
      try {
        const userName = userProfile.full_name || "there";
        
        if (action === "approve") {
          await resend.emails.send({
            from: "Pittch <noreply@pittch.com>",
            to: [userProfile.email],
            subject: "Your credit refund request has been approved",
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Credit Refund Approved ✓</h2>
                <p>Hi ${userName},</p>
                <p>Great news! Your credit refund request has been approved and your credit has been restored.</p>
                <div style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <p style="margin: 5px 0;"><strong>Brand:</strong> ${request.brand_name}</p>
                  <p style="margin: 5px 0;"><strong>Email:</strong> ${request.email}</p>
                </div>
                <p>Your unlock credit has been added back to your account and is ready to use.</p>
                <p>Thank you for reporting this invalid email – it helps us improve our database quality!</p>
                <p style="color: #666; margin-top: 30px;">– The Pittch Team</p>
              </div>
            `,
          });
          console.log("Approval email sent to:", userProfile.email);
        } else {
          await resend.emails.send({
            from: "Pittch <noreply@pittch.com>",
            to: [userProfile.email],
            subject: "Update on your credit refund request",
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #333;">Credit Refund Request Update</h2>
                <p>Hi ${userName},</p>
                <p>We've reviewed your credit refund request and unfortunately we're unable to approve it at this time.</p>
                <div style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <p style="margin: 5px 0;"><strong>Brand:</strong> ${request.brand_name}</p>
                  <p style="margin: 5px 0;"><strong>Email:</strong> ${request.email}</p>
                  ${adminNotes ? `<p style="margin: 5px 0;"><strong>Reason:</strong> ${adminNotes}</p>` : ''}
                </div>
                <p>If you believe this decision was made in error, please reach out to our support team.</p>
                <p style="color: #666; margin-top: 30px;">– The Pittch Team</p>
              </div>
            `,
          });
          console.log("Denial email sent to:", userProfile.email);
        }
      } catch (emailError) {
        console.error("Failed to send notification email:", emailError);
        // Don't throw - email failure shouldn't fail the refund process
      }
    }

    // Log the admin action
    await serviceClient.from("admin_actions").insert({
      admin_user_id: user.id,
      target_user_id: request.user_id,
      action_type: action === "approve" ? "credit_refund_approved" : "credit_refund_denied",
      details: {
        request_id: requestId,
        email: request.email,
        brand_name: request.brand_name,
        admin_notes: adminNotes,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: action === "approve" 
          ? "Refund approved and credit restored"
          : "Refund request denied",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error processing credit refund:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
