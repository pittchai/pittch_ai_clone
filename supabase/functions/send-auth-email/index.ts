import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendEmailRequest {
  email: string;
  type: "signup" | "recovery" | "email_change";
  origin?: string; // Optional origin for dynamic verification URL
}

interface VerifyCodeRequest {
  email: string;
  code: string;
  type: "signup" | "recovery" | "email_change";
}

interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}

const generateCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const generateToken = (): string => {
  return crypto.randomUUID();
};

const getSignupEmailWithLink = (verificationUrl: string): { subject: string; html: string } => {
  const baseStyles = `
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  `;

  return {
    subject: "Verify your Pittch email",
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="${baseStyles} background-color: #f4f4f5; margin: 0; padding: 40px 20px;">
        <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 48px 40px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);">
          <!-- Logo/Brand -->
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #18181b; font-size: 28px; font-weight: 700; margin: 0;">Pittch</h1>
          </div>
          
          <!-- Main Content -->
          <div style="text-align: center; margin-bottom: 32px;">
            <h2 style="color: #18181b; font-size: 22px; font-weight: 600; margin: 0 0 12px 0;">Verify your email to get started</h2>
            <p style="color: #71717a; font-size: 15px; margin: 0; line-height: 1.6;">
              Click the button below to verify your email address and activate your Pittch account.
            </p>
          </div>
          
          <!-- CTA Button -->
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${verificationUrl}" 
               style="display: inline-block; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 16px 40px; border-radius: 50px; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.4);">
              Verify Email Address
            </a>
          </div>
          
          <!-- Alternative Link -->
          <div style="text-align: center; margin-bottom: 32px;">
            <p style="color: #a1a1aa; font-size: 13px; margin: 0 0 8px 0;">Or copy and paste this link into your browser:</p>
            <p style="color: #52525b; font-size: 12px; margin: 0; word-break: break-all; background: #f4f4f5; padding: 12px; border-radius: 8px;">
              ${verificationUrl}
            </p>
          </div>
          
          <!-- Footer -->
          <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
            <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This link expires in 24 hours.</p>
            <p style="color: #a1a1aa; font-size: 12px; margin: 8px 0 0 0;">If you didn't create a Pittch account, you can safely ignore this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
};

const getEmailContent = (type: string, code: string): { subject: string; html: string } => {
  const baseStyles = `
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  `;

  const codeDisplay = `
    <div style="background: #f4f4f5; border-radius: 8px; padding: 20px; display: inline-block; margin: 16px 0;">
      <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #18181b; font-family: monospace;">${code}</span>
    </div>
  `;

  switch (type) {
    case "signup":
      return {
        subject: "Confirm your Pittch account",
        html: `
          <div style="${baseStyles} max-width: 400px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 40px;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 8px 0;">Welcome to Pittch!</h1>
              <p style="color: #71717a; font-size: 14px; margin: 0;">Please verify your email address</p>
            </div>
            <div style="text-align: center; margin-bottom: 32px;">
              <p style="color: #52525b; font-size: 14px; margin: 0 0 16px 0;">Enter this 6-digit code to confirm your account:</p>
              ${codeDisplay}
            </div>
            <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
              <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This code expires in 10 minutes.</p>
              <p style="color: #a1a1aa; font-size: 12px; margin: 8px 0 0 0;">If you didn't sign up for Pittch, you can safely ignore this email.</p>
            </div>
          </div>
        `,
      };

    case "recovery":
      return {
        subject: "Reset your Pittch password",
        html: `
          <div style="${baseStyles} max-width: 400px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 40px;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 8px 0;">Reset Your Password</h1>
              <p style="color: #71717a; font-size: 14px; margin: 0;">We received a request to reset your password</p>
            </div>
            <div style="text-align: center; margin-bottom: 32px;">
              <p style="color: #52525b; font-size: 14px; margin: 0 0 16px 0;">Enter this 6-digit code to reset your password:</p>
              ${codeDisplay}
            </div>
            <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
              <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This code expires in 10 minutes.</p>
              <p style="color: #a1a1aa; font-size: 12px; margin: 8px 0 0 0;">If you didn't request a password reset, you can safely ignore this email.</p>
            </div>
          </div>
        `,
      };

    case "email_change":
      return {
        subject: "Confirm your new email address",
        html: `
          <div style="${baseStyles} max-width: 400px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 40px;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 8px 0;">Confirm Email Change</h1>
              <p style="color: #71717a; font-size: 14px; margin: 0;">You requested to change your email address</p>
            </div>
            <div style="text-align: center; margin-bottom: 32px;">
              <p style="color: #52525b; font-size: 14px; margin: 0 0 16px 0;">Enter this 6-digit code to confirm your new email:</p>
              ${codeDisplay}
            </div>
            <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
              <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This code expires in 10 minutes.</p>
              <p style="color: #a1a1aa; font-size: 12px; margin: 8px 0 0 0;">If you didn't request this change, please secure your account immediately.</p>
            </div>
          </div>
        `,
      };

    default:
      return {
        subject: "Your Pittch verification code",
        html: `
          <div style="${baseStyles} max-width: 400px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 40px;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 8px 0;">Verification Code</h1>
            </div>
            <div style="text-align: center; margin-bottom: 32px;">
              <p style="color: #52525b; font-size: 14px; margin: 0 0 16px 0;">Enter this 6-digit code:</p>
              ${codeDisplay}
            </div>
            <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
              <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This code expires in 10 minutes.</p>
            </div>
          </div>
        `,
      };
  }
};

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "send";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (action === "reset-password") {
      // Reset password after verification
      const { email, code, newPassword }: ResetPasswordRequest = await req.json();

      console.log("Resetting password for:", email);

      if (!email || !code || !newPassword) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Find a verified code (must have been verified already)
      console.log("Reset password - Looking for verified code for:", email.toLowerCase(), "code:", code);
      
      // Query all recovery codes for this email/code and filter for verified ones
      const { data: verifications, error: findError } = await supabase
        .from("email_verifications")
        .select("*")
        .eq("email", email.toLowerCase())
        .eq("code", code)
        .eq("type", "recovery")
        .order("created_at", { ascending: false });

      console.log("Query returned:", verifications?.length || 0, "records");
      if (verifications && verifications.length > 0) {
        console.log("Records found:", verifications.map(v => ({ id: v.id, verified_at: v.verified_at })));
      }

      // Filter in code for non-null verified_at
      const verification = verifications?.find(v => v.verified_at !== null);

      if (findError) {
        console.error("Error finding verification:", findError);
        return new Response(JSON.stringify({ error: "Failed to verify code" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (!verification) {
        console.error("No verified code found for:", email, "with code:", code);
        return new Response(JSON.stringify({ error: "Invalid or expired code. Please start over.", success: false }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      console.log("Found verified code for:", email);

      // Find the user by email
      const { data: userData, error: userError } = await supabase.auth.admin.listUsers();

      if (userError) {
        console.error("Error finding user:", userError);
        return new Response(JSON.stringify({ error: "Failed to find user" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const user = userData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());

      console.log("User found:", user ? user.id : "NOT FOUND");

      if (!user) {
        return new Response(JSON.stringify({ error: "User not found", success: false }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Update the user's password
      const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
        password: newPassword,
      });

      if (updateError) {
        console.error("Error updating password:", updateError);
        return new Response(JSON.stringify({ error: "Failed to update password" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Delete the used verification code
      await supabase.from("email_verifications").delete().eq("id", verification.id);

      console.log("Password reset successfully for:", email);

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    } else if (action === "verify") {
      // Verify the code
      const { email, code, type }: VerifyCodeRequest = await req.json();

      console.log("Verifying code for:", { email, type });

      if (!email || !code || !type) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Find a valid verification code
      const now = new Date().toISOString();
      const { data: verification, error: findError } = await supabase
        .from("email_verifications")
        .select("*")
        .eq("email", email.toLowerCase())
        .eq("code", code)
        .eq("type", type)
        .is("verified_at", null)
        .gt("expires_at", now)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (findError) {
        console.error("Error finding verification:", findError);
        return new Response(JSON.stringify({ error: "Failed to verify code" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      if (!verification) {
        return new Response(JSON.stringify({ error: "Invalid or expired code", valid: false }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Mark as verified
      const { error: updateError } = await supabase
        .from("email_verifications")
        .update({ verified_at: now })
        .eq("id", verification.id);

      if (updateError) {
        console.error("Error updating verification:", updateError);
      }

      // For signup type, also confirm the email in Supabase auth
      if (type === "signup") {
        // Get the user by email
        const { data: userData, error: userError } = await supabase.auth.admin.listUsers();
        if (!userError && userData) {
          const user = userData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
          if (user && !user.email_confirmed_at) {
            // Confirm the email
            const { error: confirmError } = await supabase.auth.admin.updateUserById(user.id, {
              email_confirm: true,
            });
            if (confirmError) {
              console.error("Error confirming email in Supabase:", confirmError);
            } else {
              console.log("Email confirmed in Supabase for:", email);
            }
          }
        }
      }

      console.log("Code verified successfully for:", email);

      return new Response(JSON.stringify({ success: true, valid: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    } else {
      // Send verification email
      const { email, type, origin }: SendEmailRequest = await req.json();

      console.log("Sending verification email to:", { email, type, origin });

      if (!email || !type) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      let subject: string;
      let html: string;
      let tokenOrCode: string;
      let expiresAt: string;

      if (type === "signup") {
        // For signup, use a 6-digit code (same as recovery)
        tokenOrCode = generateCode();
        expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

        const emailContent = getEmailContent("signup", tokenOrCode);
        subject = emailContent.subject;
        html = emailContent.html;
      } else {
        // For recovery, check if user exists before sending email
        if (type === "recovery") {
          // Check if user exists by querying the profiles table (bypasses auth.users pagination limits)
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("id")
            .eq("email", email.toLowerCase())
            .maybeSingle();
          
          if (profileError || !profile) {
            console.log("User not found for recovery, returning silent success:", email);
            // For security, don't reveal the user doesn't exist - return success
            return new Response(JSON.stringify({ success: true }), {
              status: 200,
              headers: { "Content-Type": "application/json", ...corsHeaders },
            });
          }
          
          console.log("User found for recovery:", profile.id);
          console.log("User exists, proceeding with recovery email for:", email);
        }
        
        // For recovery and email_change, use 6-digit code
        tokenOrCode = generateCode();
        expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes
        const emailContent = getEmailContent(type, tokenOrCode);
        subject = emailContent.subject;
        html = emailContent.html;
      }

      // Store the code/token in the database
      const { error: insertError } = await supabase.from("email_verifications").insert({
        email: email.toLowerCase(),
        code: tokenOrCode,
        type,
        expires_at: expiresAt,
      });

      if (insertError) {
        console.error("Error storing verification code:", insertError);
        return new Response(JSON.stringify({ error: "Failed to create verification" }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      // Send the email using verified pittch.ai domain
      const emailResponse = await resend.emails.send({
        from: "Pittch <noreply@pittch.ai>",
        to: [email],
        subject,
        html,
      });

      console.log("Email sent successfully:", emailResponse);
      
      // Check for Resend errors
      if (emailResponse.error) {
        console.error("Resend API error:", emailResponse.error);
        return new Response(JSON.stringify({ 
          error: "Failed to send email", 
          details: emailResponse.error 
        }), {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
  } catch (error: any) {
    console.error("Error in send-auth-email:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
