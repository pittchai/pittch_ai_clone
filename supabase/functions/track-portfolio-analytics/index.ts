import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple hash function for IP privacy
const hashIP = async (ip: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(ip + Deno.env.get('SUPABASE_ANON_KEY'));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
};

// Detect device type from user agent
const getDeviceType = (userAgent: string): string => {
  if (/mobile/i.test(userAgent)) return 'mobile';
  if (/tablet|ipad/i.test(userAgent)) return 'tablet';
  return 'desktop';
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    const { type, portfolioId, visitorId, eventType, eventData, viewId, durationMs, referrer, userAgent: clientUserAgent } = body;

    // Get IP and user agent from request headers
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
               req.headers.get('x-real-ip') || 
               'unknown';
    const userAgent = clientUserAgent || req.headers.get('user-agent') || '';

    console.log(`[track-portfolio-analytics] Type: ${type}, Portfolio: ${portfolioId}`);

    if (type === 'view') {
      // Validate portfolio exists
      const { data: portfolio, error: portfolioError } = await supabase
        .from('creator_portfolios')
        .select('id')
        .eq('id', portfolioId)
        .eq('is_published', true)
        .single();

      if (portfolioError || !portfolio) {
        console.error('[track-portfolio-analytics] Portfolio not found or not published:', portfolioId);
        return new Response(
          JSON.stringify({ error: 'Portfolio not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Hash the IP for privacy
      const ipHash = await hashIP(ip);
      const deviceType = getDeviceType(userAgent);

      // Insert view record
      const { data: viewData, error: viewError } = await supabase
        .from('portfolio_views')
        .insert({
          portfolio_id: portfolioId,
          visitor_id: visitorId,
          ip_hash: ipHash,
          user_agent: userAgent.slice(0, 500), // Limit length
          referrer: referrer?.slice(0, 500) || null,
          device_type: deviceType,
        })
        .select('id')
        .single();

      if (viewError) {
        console.error('[track-portfolio-analytics] Error inserting view:', viewError);
        return new Response(
          JSON.stringify({ error: 'Failed to track view' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`[track-portfolio-analytics] View tracked: ${viewData.id}`);
      
      return new Response(
        JSON.stringify({ success: true, viewId: viewData.id }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (type === 'event') {
      if (!eventType) {
        return new Response(
          JSON.stringify({ error: 'Event type required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Insert event record
      const { error: eventError } = await supabase
        .from('portfolio_events')
        .insert({
          portfolio_id: portfolioId,
          view_id: viewId || null,
          event_type: eventType,
          event_data: eventData || {},
        });

      if (eventError) {
        console.error('[track-portfolio-analytics] Error inserting event:', eventError);
        return new Response(
          JSON.stringify({ error: 'Failed to track event' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`[track-portfolio-analytics] Event tracked: ${eventType}`);
      
      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (type === 'duration') {
      if (!viewId || !durationMs) {
        return new Response(
          JSON.stringify({ error: 'View ID and duration required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Update view with session duration
      const { error: updateError } = await supabase
        .from('portfolio_views')
        .update({ session_duration_ms: durationMs })
        .eq('id', viewId);

      if (updateError) {
        console.error('[track-portfolio-analytics] Error updating duration:', updateError);
        return new Response(
          JSON.stringify({ error: 'Failed to update duration' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log(`[track-portfolio-analytics] Duration updated: ${durationMs}ms`);
      
      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid request type' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[track-portfolio-analytics] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
