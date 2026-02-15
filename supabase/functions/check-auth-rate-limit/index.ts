import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.86.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Rate limit configuration
const RATE_LIMITS = {
  login: {
    maxAttempts: 5,        // Max attempts before blocking
    windowMinutes: 15,      // Time window to count attempts
    blockMinutes: 30,       // How long to block after exceeding limit
  },
  signup: {
    maxAttempts: 3,
    windowMinutes: 60,
    blockMinutes: 60,
  },
  password_reset: {
    maxAttempts: 3,
    windowMinutes: 60,
    blockMinutes: 120,
  },
};

interface RateLimitRequest {
  identifier: string;  // email address
  attemptType: 'login' | 'signup' | 'password_reset';
  action: 'check' | 'increment';
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { identifier, attemptType, action }: RateLimitRequest = await req.json();

    if (!identifier || !attemptType || !action) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize identifier (lowercase email)
    const normalizedIdentifier = identifier.toLowerCase().trim();
    
    const config = RATE_LIMITS[attemptType];
    if (!config) {
      return new Response(
        JSON.stringify({ error: 'Invalid attempt type' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - config.windowMinutes * 60 * 1000);

    // Get existing rate limit record
    const { data: existing, error: fetchError } = await supabase
      .from('auth_rate_limits')
      .select('*')
      .eq('identifier', normalizedIdentifier)
      .eq('attempt_type', attemptType)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('Error fetching rate limit:', fetchError);
      // Don't block on database errors - fail open but log
      return new Response(
        JSON.stringify({ allowed: true, remainingAttempts: config.maxAttempts }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if currently blocked
    if (existing?.blocked_until) {
      const blockedUntil = new Date(existing.blocked_until);
      if (blockedUntil > now) {
        const remainingMinutes = Math.ceil((blockedUntil.getTime() - now.getTime()) / 60000);
        console.log(`Rate limit: ${normalizedIdentifier} blocked for ${attemptType} until ${blockedUntil.toISOString()}`);
        return new Response(
          JSON.stringify({ 
            allowed: false, 
            blocked: true,
            blockedUntil: blockedUntil.toISOString(),
            remainingMinutes,
            message: `Too many attempts. Please try again in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Filter timestamps within the window
    const recentAttempts = (existing?.attempt_timestamps || [])
      .map((ts: string) => new Date(ts))
      .filter((ts: Date) => ts > windowStart);

    if (action === 'check') {
      const remainingAttempts = Math.max(0, config.maxAttempts - recentAttempts.length);
      return new Response(
        JSON.stringify({ 
          allowed: remainingAttempts > 0,
          remainingAttempts,
          blocked: false,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Action is 'increment' - add new attempt
    const newAttempts = [...recentAttempts.map((d: Date) => d.toISOString()), now.toISOString()];
    const attemptCount = newAttempts.length;
    
    // Determine if we should block
    let blockedUntil: string | null = null;
    if (attemptCount >= config.maxAttempts) {
      blockedUntil = new Date(now.getTime() + config.blockMinutes * 60 * 1000).toISOString();
      console.log(`Rate limit: Blocking ${normalizedIdentifier} for ${attemptType} until ${blockedUntil}`);
    }

    // Upsert the rate limit record
    const { error: upsertError } = await supabase
      .from('auth_rate_limits')
      .upsert({
        identifier: normalizedIdentifier,
        attempt_type: attemptType,
        attempt_timestamps: newAttempts,
        blocked_until: blockedUntil,
        updated_at: now.toISOString(),
      }, {
        onConflict: 'identifier,attempt_type',
      });

    if (upsertError) {
      console.error('Error upserting rate limit:', upsertError);
    }

    const remainingAttempts = Math.max(0, config.maxAttempts - attemptCount);

    if (blockedUntil) {
      return new Response(
        JSON.stringify({ 
          allowed: false,
          blocked: true,
          blockedUntil,
          remainingMinutes: config.blockMinutes,
          message: `Too many attempts. Please try again in ${config.blockMinutes} minutes.`
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ 
        allowed: true,
        remainingAttempts,
        blocked: false,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in check-auth-rate-limit:', error);
    // Fail open on errors - don't block legitimate users due to bugs
    return new Response(
      JSON.stringify({ allowed: true, remainingAttempts: 5 }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
