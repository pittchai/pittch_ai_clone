import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";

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
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { type, reminderType, invoice, formData } = await req.json();

    console.log('Regenerating invoice email:', type, reminderType);

    // Check AI credits (credits are reserved atomically in this call)
    const { checkAICredits } = await import('../_shared/ai-credits.ts');
    const creditCheck = await checkAICredits(user.id);
    if (!creditCheck.allowed) {
      return new Response(JSON.stringify({ error: creditCheck.error, remaining: creditCheck.remaining }), {
        status: creditCheck.statusCode || 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    let prompt = '';
    let systemPrompt = 'You are a professional invoice email writer for UGC creators. Always favor the creator, be confident and professional. Return only valid JSON with "subject" and "body" keys.';

    // Format payment links if available
    let paymentInstructions = '';
    if (formData?.paymentLinks && Object.keys(formData.paymentLinks).length > 0) {
      const methods: string[] = [];
      if (formData.paymentLinks.zelle) methods.push(`Zelle: ${formData.paymentLinks.zelle}`);
      if (formData.paymentLinks.venmo) methods.push(`Venmo: ${formData.paymentLinks.venmo}`);
      if (formData.paymentLinks.paypal) methods.push(`PayPal: ${formData.paymentLinks.paypal}`);
      paymentInstructions = `\n\nPayment Methods Available:\n${methods.join('\n')}`;
    }

    if (type === 'email') {
      prompt = `Generate a new professional invoice email for this UGC creator deal:

Brand: ${invoice.brandName}
Contact: ${invoice.brandContactName || 'Brand Representative'}
Amount: ${invoice.currency} ${invoice.total}
Due Date: ${invoice.dueDate}
Payment Terms: ${invoice.paymentTerms}
Invoice Number: ${invoice.invoiceNumber}
${paymentInstructions}

Write a warm, professional email that:
- Thanks them for the collaboration
- Clearly states the amount and due date
- Includes payment instructions if payment methods are provided
- Is confident but friendly

Return JSON: {"subject": "string", "body": "string"}`;

    } else if (type === 'reminder') {
      const toneMap: Record<string, string> = {
        'upcoming': 'friendly and professional - payment is coming up in 3 days. Use phrases like "Just a heads up..."',
        'due': 'direct and clear - payment is due today. Be firm but professional.',
        'late': 'firm and serious - payment is 7 days overdue. This is unacceptable. Be assertive.'
      };

      prompt = `Generate a payment reminder email with this tone: ${toneMap[reminderType] || 'professional'}

Brand: ${invoice.brandName}
Amount: ${invoice.currency} ${invoice.total}
Invoice Number: ${invoice.invoiceNumber}
Due Date: ${invoice.dueDate}
${paymentInstructions}

The email should match the urgency level. Include payment instructions if methods are provided.

Return JSON: {"subject": "string", "body": "string"}`;

    } else if (type === 'escalation') {
      prompt = `Generate a FINAL ESCALATION email for a severely overdue payment (14+ days late).

Brand: ${invoice.brandName}
Amount: ${invoice.currency} ${invoice.total}
Invoice Number: ${invoice.invoiceNumber}
Due Date: ${invoice.dueDate}
${paymentInstructions}

This email should be:
- Very firm and direct
- Mention potential consequences (collections, legal action, public disclosure)
- Demand immediate payment
- Set a final deadline
- Still maintain professionalism

Return JSON: {"subject": "string", "body": "string"}`;
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw new Error('AI gateway error');
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('No content in AI response');
    }

    // Parse JSON from response
    let result;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (parseError) {
      console.error('JSON parse error:', parseError, 'Content:', content);
      throw new Error('Failed to parse AI response');
    }

    console.log('Email regenerated successfully');

    // Credits already reserved atomically in checkAICredits

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('Error in regenerate-invoice-email:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to regenerate email';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
