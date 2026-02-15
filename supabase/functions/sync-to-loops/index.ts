import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  record: {
    id: string;
    email: string;
    raw_user_meta_data?: {
      full_name?: string;
      first_name?: string;
      last_name?: string;
    };
  };
  old_record?: {
    id: string;
    email: string;
  };
}

function parseFullName(fullName?: string): { firstName: string; lastName: string } {
  if (!fullName) {
    return { firstName: '', lastName: '' };
  }
  
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  
  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOOPS_API_KEY = Deno.env.get('LOOPS_API_KEY');

    if (!LOOPS_API_KEY) {
      console.error('LOOPS_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Loops API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const payload: WebhookPayload = await req.json();
    console.log('Received webhook payload:', JSON.stringify(payload, null, 2));

    const { type, record, old_record } = payload;

    if (!record && type !== 'DELETE') {
      console.error('No record in payload');
      return new Response(
        JSON.stringify({ error: 'No record in payload' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let loopsPayload: Record<string, unknown>;

    if (type === 'DELETE') {
      // For delete, we need to use the old_record or record
      const deletedRecord = old_record || record;
      if (!deletedRecord?.id) {
        console.error('No record ID for delete operation');
        return new Response(
          JSON.stringify({ error: 'No record ID for delete' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      loopsPayload = {
        userId: deletedRecord.id,
        email: deletedRecord.email,
        delete: true,
      };
      console.log('Sending delete to Loops:', JSON.stringify(loopsPayload, null, 2));
    } else {
      // INSERT or UPDATE
      const metadata = record.raw_user_meta_data || {};
      
      // Try to get first/last name from metadata, or parse from full_name
      let firstName = metadata.first_name || '';
      let lastName = metadata.last_name || '';
      
      if (!firstName && metadata.full_name) {
        const parsed = parseFullName(metadata.full_name);
        firstName = parsed.firstName;
        lastName = parsed.lastName;
      }

      loopsPayload = {
        userId: record.id,
        email: record.email,
        firstName,
        lastName,
        source: 'pittch',
      };
      console.log('Sending upsert to Loops:', JSON.stringify(loopsPayload, null, 2));
    }

    // Send to Loops Contacts API
    const isDelete = loopsPayload.delete === true;
    const apiUrl = isDelete 
      ? 'https://app.loops.so/api/v1/contacts/delete'
      : 'https://app.loops.so/api/v1/contacts/update';

    const loopsResponse = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LOOPS_API_KEY}`,
      },
      body: JSON.stringify(loopsPayload),
    });

    const responseText = await loopsResponse.text();
    console.log('Loops response status:', loopsResponse.status);
    console.log('Loops response body:', responseText);

    if (!loopsResponse.ok) {
      console.error('Failed to sync to Loops:', responseText);
      return new Response(
        JSON.stringify({ error: 'Failed to sync to Loops', details: responseText }),
        { status: loopsResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, type, userId: record?.id || old_record?.id }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in sync-to-loops:', error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
