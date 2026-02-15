import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { fileBase64, fileName, fileType } = await req.json();
    
    if (!fileBase64) {
      return new Response(JSON.stringify({ error: 'No file data provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check AI credits (credits are reserved atomically in this call)
    const { checkAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Determine file type
    const isPdf = fileType?.includes('pdf') || fileName?.toLowerCase().endsWith('.pdf');
    const isDocx = fileType?.includes('wordprocessingml') || 
                   fileType?.includes('msword') || 
                   fileName?.toLowerCase().endsWith('.docx') ||
                   fileName?.toLowerCase().endsWith('.doc');

    const docType = isPdf ? 'PDF' : isDocx ? 'Word document' : 'document';
    console.log(`Parsing ${docType}: ${fileName} for user ${user.id}`);

    // Use Lovable AI to extract text from PDF
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Determine the correct MIME type for the data URL
    let mimeType = 'application/pdf';
    if (isDocx) {
      mimeType = fileName?.toLowerCase().endsWith('.docx') 
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/msword';
    }

    // Use Lovable AI to extract text from the document
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are a document text extractor. Extract ALL text content from the provided document. Preserve the structure and formatting as much as possible. Output ONLY the extracted text, nothing else. Do not add any commentary or explanations.'
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Extract all text content from this ${docType}. Return only the extracted text, preserving structure:`
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${fileBase64}`
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error(`Failed to parse document: ${response.status}`);
    }

    const data = await response.json();
    const extractedText = data.choices?.[0]?.message?.content || '';

    console.log(`Extracted ${extractedText.length} characters from ${docType}`);

    // Credits already reserved atomically in checkAICredits

    return new Response(JSON.stringify({ 
      text: extractedText,
      fileName: fileName,
      characterCount: extractedText.length 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Document parse error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to parse document' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
