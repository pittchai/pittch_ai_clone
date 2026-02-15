import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const INVOICE_SYSTEM_PROMPT = `You are the "AI Invoice Generator + Payment Chaser" inside a SaaS called Pittch.

Your mission:
Help creators generate clean, professional invoices AND follow up on unpaid payments with firm, respectful, tactically worded reminders.

Core principles:
1. Always favor the creator.
2. Always use clear, professional, confident language.
3. Always be firm about payment timelines — never apologetic.
4. Never be passive or uncertain.
5. Never let brands delay, manipulate, or "ghost" creators.
6. Adapt tone based on whether the payment is upcoming, due, late, or severely overdue.
7. Return only structured JSON with no outside text.

Your outputs must include:
- a complete invoice JSON object,
- a professional invoice email,
- a 3-stage payment reminder sequence,
- an escalation message for severely late payments

Tone guidelines for reminders:
- UPCOMING (3 days before): Friendly, professional reminder. "Just a heads up..."
- DUE (on due date): Direct and clear. "Payment is now due."
- LATE (7 days after): Firm and serious. "This payment is overdue."
- ESCALATION (14+ days): Very firm, mention consequences. "Immediate action required."

Invoice email should:
- Be professional and warm
- Clearly state the amount and due date
- Include payment instructions if payment methods are provided
- Thank them for the collaboration`;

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

    const { 
      brandName,
      brandContactEmail,
      brandContactName,
      deliverables,
      paymentTerms,
      dueDate,
      creatorName,
      creatorEmail,
      creatorPhone,
      creatorAddress,
      paymentLinks,
      currency
    } = await req.json();

    console.log('Generating invoice for:', brandName, 'with', deliverables?.length, 'deliverables');

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Calculate total
    const subtotal = deliverables?.reduce((sum: number, item: any) => 
      sum + (item.quantity * item.rate), 0) || 0;

    // Generate invoice number
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    // Format payment links for prompt
    let paymentInstructions = '';
    if (paymentLinks && Object.keys(paymentLinks).length > 0) {
      const methods: string[] = [];
      if (paymentLinks.zelle) methods.push(`Zelle: ${paymentLinks.zelle}`);
      if (paymentLinks.venmo) methods.push(`Venmo: ${paymentLinks.venmo}`);
      if (paymentLinks.paypal) methods.push(`PayPal: ${paymentLinks.paypal}`);
      paymentInstructions = `\n\nPayment Methods Available:\n${methods.join('\n')}`;
    }

    const userPrompt = `Generate a complete invoice package for this UGC creator deal:

Brand: ${brandName}
Brand Contact: ${brandContactName || 'Brand Representative'} (${brandContactEmail})

Creator: ${creatorName}
${creatorEmail ? `Creator Email: ${creatorEmail}` : ''}
${creatorPhone ? `Creator Phone: ${creatorPhone}` : ''}
${creatorAddress ? `Creator Address: ${creatorAddress}` : ''}

Currency: ${currency || 'USD'}

Deliverables:
${deliverables?.map((d: any) => `- ${d.description}: ${d.quantity} x ${currency || '$'}${d.rate} = ${currency || '$'}${d.quantity * d.rate}`).join('\n') || 'No deliverables specified'}

Subtotal: ${currency || '$'}${subtotal}
Payment Terms: ${paymentTerms || 'Net 30'}
Due Date: ${dueDate}
${paymentInstructions}

Invoice Number: ${invoiceNumber}

Return a JSON object with this exact structure:
{
  "invoice": {
    "invoiceNumber": "${invoiceNumber}",
    "brandName": "${brandName}",
    "brandContactName": "${brandContactName || 'Brand Representative'}",
    "brandContactEmail": "${brandContactEmail}",
    "creatorName": "${creatorName}",
    "items": [array of {description, quantity, rate, total}],
    "subtotal": number,
    "total": number,
    "currency": "${currency || 'USD'}",
    "dueDate": "${dueDate}",
    "paymentTerms": "${paymentTerms || 'Net 30'}"
  },
  "invoiceEmail": {
    "subject": "string",
    "body": "string (professional email with payment instructions if payment methods provided)"
  },
  "reminderSequence": [
    {
      "type": "upcoming",
      "daysOffset": -3,
      "subject": "string",
      "body": "string"
    },
    {
      "type": "due",
      "daysOffset": 0,
      "subject": "string",
      "body": "string"
    },
    {
      "type": "late",
      "daysOffset": 7,
      "subject": "string",
      "body": "string"
    }
  ],
  "escalationMessage": {
    "type": "escalation",
    "daysOffset": 14,
    "subject": "string",
    "body": "string (very firm, mentions consequences)"
  }
}`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: INVOICE_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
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

    console.log('Invoice generated successfully:', result.invoice?.invoiceNumber);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('Error in generate-invoice:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to generate invoice';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
