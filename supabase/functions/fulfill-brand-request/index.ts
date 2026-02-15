import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const LOGO_DEV_API_KEY = Deno.env.get("LOGO_DEV_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  requestId: string;
  userEmail: string;
  brandName: string;
  brandUrl?: string;
}

function getLogoUrl(brandUrl?: string, brandName?: string): string | null {
  if (!LOGO_DEV_API_KEY) return null;
  
  let domain: string | null = null;
  
  if (brandUrl) {
    try {
      const url = new URL(brandUrl.startsWith('http') ? brandUrl : `https://${brandUrl}`);
      domain = url.hostname.replace('www.', '');
    } catch {
      // Fall through to brand name fallback
    }
  }
  
  // Fallback: derive from brand name
  if (!domain && brandName) {
    domain = brandName.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
  }
  
  return domain 
    ? `https://img.logo.dev/${domain}?token=${LOGO_DEV_API_KEY}&size=200&format=png` 
    : null;
}

function getDisplayDomain(brandUrl?: string): string | null {
  if (!brandUrl) return null;
  try {
    const url = new URL(brandUrl.startsWith('http') ? brandUrl : `https://${brandUrl}`);
    return url.hostname.replace('www.', '');
  } catch {
    return null;
  }
}

function getFullUrl(brandUrl?: string): string | null {
  if (!brandUrl) return null;
  return brandUrl.startsWith('http') ? brandUrl : `https://${brandUrl}`;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userEmail, brandName, brandUrl }: RequestBody = await req.json();

    if (!userEmail || !brandName) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate email is not "Unknown" or invalid - prevents sending to placeholder values
    if (userEmail === "Unknown" || userEmail === "unknown" || !userEmail.includes("@")) {
      console.error("Invalid user email detected:", userEmail);
      return new Response(
        JSON.stringify({ 
          error: "Invalid user email. Cannot send fulfillment notification to unknown user.",
          details: "User email could not be resolved - check RLS policies on profiles table."
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate logo URL from brand website
    const logoUrl = getLogoUrl(brandUrl, brandName);
    const displayDomain = getDisplayDomain(brandUrl);
    const fullUrl = getFullUrl(brandUrl);

    console.log("Sending fulfillment email:", { userEmail, brandName, brandUrl, logoUrl: !!logoUrl });

    // Build the brand card section
    const logoSection = logoUrl ? `
      <div style="width: 80px; height: 80px; margin: 0 auto 16px; background: white; border-radius: 12px; padding: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <img src="${logoUrl}" alt="${brandName}" style="width: 100%; height: 100%; object-fit: contain;">
      </div>
    ` : '';

    const websiteSection = fullUrl && displayDomain ? `
      <a href="${fullUrl}" target="_blank" style="color: #7c3aed; text-decoration: none; font-size: 14px;">
        ${displayDomain} ↗
      </a>
    ` : '';

    // Send notification email
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Pittch <noreply@pittch.ai>",
        to: [userEmail],
        subject: `Your brand request has been fulfilled! 🎉`,
        html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
  <div style="background: white; border-radius: 16px; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
    <!-- Pittch Logo Header -->
    <div style="text-align: center; margin-bottom: 32px;">
      <img src="https://pittch.ai/pittch-icon.png" alt="Pittch" style="height: 48px; width: auto;">
    </div>
    
    <!-- Main Heading -->
    <h1 style="font-size: 24px; font-weight: 700; margin: 0 0 16px 0; color: #1a1a1a; text-align: center;">
      Good news! 🎉
    </h1>
    
    <p style="font-size: 16px; margin: 0 0 24px 0; text-align: center; color: #4b5563;">
      Your brand request has been fulfilled!
    </p>
    
    <!-- Brand Card -->
    <div style="background: linear-gradient(135deg, #f8f5ff 0%, #faf5ff 100%); border-radius: 16px; padding: 28px; margin: 24px 0; text-align: center; border: 1px solid #e9d5ff;">
      ${logoSection}
      
      <h2 style="font-size: 22px; font-weight: 700; color: #1a1a1a; margin: 0 0 8px 0;">
        ${brandName}
      </h2>
      
      ${websiteSection}
    </div>
    
    <p style="font-size: 15px; margin: 0 0 28px 0; text-align: center; color: #6b7280;">
      ${brandName} has been added to the Pittch directory. You can now find and pitch them directly!
    </p>
    
    <!-- CTA Button -->
    <div style="text-align: center; margin: 32px 0;">
      <a href="https://pittch.ai/brands" 
         style="display: inline-block; background: linear-gradient(135deg, #7c3aed 0%, #9333ea 100%); color: white; padding: 14px 32px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(124, 58, 237, 0.3);">
        Find ${brandName} in Directory
      </a>
    </div>
    
    <!-- Footer -->
    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;">
    
    <p style="font-size: 12px; color: #9ca3af; text-align: center; margin: 0;">
      You're receiving this because you requested a brand on Pittch.<br>
      <a href="https://pittch.ai" style="color: #7c3aed; text-decoration: none;">Visit Pittch</a>
    </p>
  </div>
</body>
</html>
        `,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      console.error("Resend API error:", errorData);
      throw new Error(`Failed to send email: ${errorData}`);
    }

    const emailResult = await emailResponse.json();
    console.log("Email sent successfully:", emailResult);

    return new Response(
      JSON.stringify({ success: true, emailId: emailResult.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in fulfill-brand-request:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
