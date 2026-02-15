import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[TRACK-EMAIL-CLICK] ${step}${detailsStr}`);
};

// Validate URL to prevent open redirect attacks
const isValidRedirectUrl = (urlString: string): boolean => {
  try {
    const url = new URL(urlString);
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(url.protocol)) {
      return false;
    }
    // Block data: and javascript: schemes that might slip through
    if (urlString.toLowerCase().startsWith('javascript:') || 
        urlString.toLowerCase().startsWith('data:')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const url = new URL(req.url);
    const emailId = url.searchParams.get('id');
    const targetUrl = url.searchParams.get('url');

    if (!targetUrl) {
      return new Response("Missing URL parameter", { status: 400 });
    }

    const decodedUrl = decodeURIComponent(targetUrl);

    // Validate URL before redirecting
    if (!isValidRedirectUrl(decodedUrl)) {
      logStep("Invalid redirect URL blocked", { url: decodedUrl });
      return new Response("Invalid redirect URL", { status: 400 });
    }

    if (emailId) {
      logStep("Tracking click", { emailId, url: decodedUrl });

      // Record the click
      const { error } = await supabaseClient
        .from('email_clicks')
        .insert({
          email_sequence_id: emailId,
          url: decodedUrl,
        });

      if (error) {
        logStep("Error recording click", { error });
      } else {
        logStep("Click tracked successfully", { emailId });
      }
    }

    // Redirect to the original URL
    return new Response(null, {
      status: 302,
      headers: {
        "Location": decodedUrl,
      },
    });
  } catch (error) {
    logStep("ERROR", { message: error instanceof Error ? error.message : String(error) });
    // Try to redirect anyway, but validate URL first
    const url = new URL(req.url);
    const targetUrl = url.searchParams.get('url');
    if (targetUrl) {
      const decodedUrl = decodeURIComponent(targetUrl);
      if (isValidRedirectUrl(decodedUrl)) {
        return new Response(null, {
          status: 302,
          headers: { "Location": decodedUrl },
        });
      }
      logStep("Invalid redirect URL blocked in error handler", { url: decodedUrl });
    }
    return new Response("Error processing request", { status: 500 });
  }
});
