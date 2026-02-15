import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[TRACK-EMAIL-OPEN] ${step}${detailsStr}`);
};

// 1x1 transparent GIF pixel
const TRACKING_PIXEL = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
  0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff,
  0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x01, 0x00,
  0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00,
  0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44,
  0x01, 0x00, 0x3b
]);

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const url = new URL(req.url);
    const emailId = url.searchParams.get('id');

    if (emailId) {
      logStep("Tracking open for email", { emailId });

      // Update the email_sequences record with opened_at timestamp
      const { error } = await supabaseClient
        .from('email_sequences')
        .update({ opened_at: new Date().toISOString() })
        .eq('id', emailId)
        .is('opened_at', null); // Only update if not already opened

      if (error) {
        logStep("Error updating open status", { error });
      } else {
        logStep("Open tracked successfully", { emailId });
      }
    }

    // Return the tracking pixel
    return new Response(TRACKING_PIXEL, {
      headers: {
        "Content-Type": "image/gif",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
      },
      status: 200,
    });
  } catch (error) {
    logStep("ERROR", { message: error instanceof Error ? error.message : String(error) });
    // Still return the pixel even on error
    return new Response(TRACKING_PIXEL, {
      headers: { "Content-Type": "image/gif" },
      status: 200,
    });
  }
});
