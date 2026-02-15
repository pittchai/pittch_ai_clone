import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

Deno.serve(async (req) => {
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
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const { email, brandName, emailSequenceId, reason } = await req.json();

    if (!email || !brandName) {
      throw new Error("Missing required fields: email and brandName");
    }

    // Use service role client for database operations
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Check for duplicate request
    const { data: existing } = await serviceClient
      .from("email_credit_refund_requests")
      .select("id")
      .eq("user_id", user.id)
      .eq("email", email)
      .single();

    if (existing) {
      throw new Error("You've already reported this email for a refund");
    }

    // Insert the refund request
    const { data: request, error: insertError } = await serviceClient
      .from("email_credit_refund_requests")
      .insert({
        user_id: user.id,
        email,
        brand_name: brandName,
        email_sequence_id: emailSequenceId || null,
        reason: reason || "Email address bounced/invalid",
        status: "pending",
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error("Failed to submit refund request");
    }

    // Get user's profile for the notification
    const { data: userProfile } = await serviceClient
      .from("profiles")
      .select("email, full_name")
      .eq("id", user.id)
      .single();

    // Get all admin emails
    const { data: adminRoles } = await serviceClient
      .from("user_roles")
      .select("user_id")
      .in("role", ["admin", "super_admin"]);

    if (adminRoles && adminRoles.length > 0) {
      const adminUserIds = adminRoles.map(r => r.user_id);
      
      const { data: adminProfiles } = await serviceClient
        .from("profiles")
        .select("email, full_name")
        .in("id", adminUserIds);

      if (adminProfiles && adminProfiles.length > 0) {
        const adminEmails = adminProfiles
          .filter(p => p.email)
          .map(p => p.email);

        if (adminEmails.length > 0) {
          try {
            await resend.emails.send({
              from: "Pittch <noreply@pittch.com>",
              to: adminEmails,
              subject: "New Credit Refund Request",
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #333;">New Credit Refund Request</h2>
                  <p>A user has submitted a credit refund request that needs review.</p>
                  
                  <div style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 5px 0;"><strong>User:</strong> ${userProfile?.full_name || 'Unknown'} (${userProfile?.email || 'No email'})</p>
                    <p style="margin: 5px 0;"><strong>Brand:</strong> ${brandName}</p>
                    <p style="margin: 5px 0;"><strong>Reported Email:</strong> ${email}</p>
                    ${reason ? `<p style="margin: 5px 0;"><strong>Reason:</strong> ${reason}</p>` : ''}
                    <p style="margin: 5px 0;"><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
                  </div>
                  
                  <p>Please review this request in the Admin panel under the <strong>Refunds</strong> tab.</p>
                  
                  <p style="color: #666; margin-top: 30px;">– Pittch System</p>
                </div>
              `,
            });
            console.log("Admin notification emails sent to:", adminEmails);
          } catch (emailError) {
            console.error("Failed to send admin notification:", emailError);
            // Don't fail the request if email fails
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, requestId: request.id }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error submitting refund request:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
