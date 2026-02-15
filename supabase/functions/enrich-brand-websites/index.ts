import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Common personal email domains to skip
const personalEmailDomains = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com',
  'icloud.com', 'mail.com', 'protonmail.com', 'zoho.com', 'yandex.com',
  'live.com', 'msn.com', 'me.com', 'mac.com', 'inbox.com', 'gmx.com',
  'fastmail.com', 'tutanota.com', 'hey.com', 'pm.me', 'proton.me'
]);

function extractDomainFromEmail(email: string): string | null {
  if (!email || !email.includes('@')) return null;
  
  const domain = email.split('@')[1]?.toLowerCase().trim();
  if (!domain) return null;
  
  // Skip personal email domains
  if (personalEmailDomains.has(domain)) return null;
  
  return domain;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get auth header and verify admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check admin role (admin or super_admin)
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'super_admin'])
      .limit(1);

    if (!roleData || roleData.length === 0) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { batchSize = 50 } = await req.json().catch(() => ({}));

    // Fetch leads without website but with decision_maker_email
    const { data: leads, error: fetchError } = await supabase
      .from('lead_pool')
      .select('id, name, decision_maker_email, website')
      .is('website', null)
      .not('decision_maker_email', 'is', null)
      .limit(batchSize);

    if (fetchError) {
      console.error('Error fetching leads:', fetchError);
      return new Response(JSON.stringify({ error: 'Failed to fetch leads' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!leads || leads.length === 0) {
      // Get remaining count
      const { count: remaining } = await supabase
        .from('lead_pool')
        .select('id', { count: 'exact', head: true })
        .is('website', null)
        .not('decision_maker_email', 'is', null);

      return new Response(JSON.stringify({
        enriched: 0,
        skipped: 0,
        failed: 0,
        remaining: remaining || 0,
        message: 'No leads to process'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let enriched = 0;
    let skipped = 0;
    let failed = 0;

    for (const lead of leads) {
      try {
        const domain = extractDomainFromEmail(lead.decision_maker_email);
        
        if (!domain) {
          // Personal email, skip
          skipped++;
          continue;
        }

        const websiteUrl = `https://${domain}`;

        const { error: updateError } = await supabase
          .from('lead_pool')
          .update({ website: websiteUrl })
          .eq('id', lead.id);

        if (updateError) {
          console.error(`Failed to update lead ${lead.id}:`, updateError);
          failed++;
        } else {
          enriched++;
        }
      } catch (err) {
        console.error(`Error processing lead ${lead.id}:`, err);
        failed++;
      }
    }

    // Get remaining count
    const { count: remaining } = await supabase
      .from('lead_pool')
      .select('id', { count: 'exact', head: true })
      .is('website', null)
      .not('decision_maker_email', 'is', null);

    console.log(`Website enrichment batch complete: ${enriched} enriched, ${skipped} skipped (personal emails), ${failed} failed, ${remaining} remaining`);

    return new Response(JSON.stringify({
      enriched,
      skipped,
      failed,
      remaining: remaining || 0,
      processed: leads.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in enrich-brand-websites:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
