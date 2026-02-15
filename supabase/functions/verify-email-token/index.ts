import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let token: string | null = null;
    let email: string | null = null;

    // Support both query param (for link clicks) and body (for OTP verification)
    const url = new URL(req.url);
    token = url.searchParams.get("token");

    if (!token && req.method === "POST") {
      const body = await req.json();
      token = body.code || body.token;
      email = body.email;
    }

    if (!token) {
      return new Response(JSON.stringify({ error: "Missing token" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("Verifying email token:", token);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find the verification record by token
    const now = new Date().toISOString();
    const { data: verification, error: findError } = await supabase
      .from("email_verifications")
      .select("*")
      .eq("code", token)
      .eq("type", "signup")
      .is("verified_at", null)
      .gt("expires_at", now)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (findError) {
      console.error("Error finding verification:", findError);
      return new Response(JSON.stringify({ error: "Failed to verify token" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (!verification) {
      console.log("Token not found or expired");
      return new Response(JSON.stringify({ 
        error: "Invalid or expired verification link", 
        success: false 
      }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("Found verification for email:", verification.email);

    // Mark verification as complete
    const { error: updateError } = await supabase
      .from("email_verifications")
      .update({ verified_at: now })
      .eq("id", verification.id);

    if (updateError) {
      console.error("Error updating verification:", updateError);
    }

    // Get the user by email and confirm their email
    const { data: userData, error: userError } = await supabase.auth.admin.listUsers();

    if (userError) {
      console.error("Error listing users:", userError);
      return new Response(JSON.stringify({ error: "Failed to find user" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const user = userData.users.find(
      (u) => u.email?.toLowerCase() === verification.email.toLowerCase()
    );

    if (!user) {
      console.log("User not found for email:", verification.email);
      return new Response(JSON.stringify({ 
        error: "User not found", 
        success: false 
      }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Confirm the user's email
    if (!user.email_confirmed_at) {
      const { error: confirmError } = await supabase.auth.admin.updateUserById(user.id, {
        email_confirm: true,
      });

      if (confirmError) {
        console.error("Error confirming email:", confirmError);
        return new Response(JSON.stringify({ error: "Failed to confirm email" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      console.log("Email confirmed successfully for:", verification.email);
    } else {
      console.log("Email was already confirmed for:", verification.email);
    }

    return new Response(JSON.stringify({ 
      success: true, 
      email: verification.email,
      message: "Email verified successfully" 
    }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("Error in verify-email-token:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
