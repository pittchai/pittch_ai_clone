import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Product IDs mapping - actual Stripe product IDs
const PRODUCT_TO_PLAN: Record<string, string> = {
  // NEW pricing products (Jan 2026 - $35/$95)
  "prod_TmSa3UmZAQUqsd": "growth",  // Pittch Growth Monthly ($35)
  "prod_TmSa2HYCaoLnI8": "growth",  // Pittch Growth Annual ($294)
  "prod_TmSbJBsPMZZh9V": "pro",     // Pittch Pro Monthly ($95)
  "prod_TmSd3DHty80TUP": "pro",     // Pittch Pro Annual ($798)
  // Previous products
  "prod_TkXRGcLp9z798K": "growth",
  "prod_TkXVcrTEjoQhQT": "growth",
  "prod_TkXVjuFglGWEYl": "pro",
  "prod_TkXWfbcvhP8Llo": "pro",
  // Legacy products
  "prod_TcPIGzm67Qxk1J": "growth",
  "prod_TcPiDImYWx8JHr": "pro",
};

// Plan limits (Jan 2026 update - aligned with src/config/pricing.ts)
const PLAN_LIMITS: Record<string, { contacts: number; emails: number; emailsDaily: number; aiCredits: number; unlocks: number; unlocksDaily: number }> = {
  growth: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
  pro: { contacts: 3000, emails: 3000, emailsDaily: 100, aiCredits: 1500, unlocks: 3000, unlocksDaily: 100 },
};

const logStep = (step: string, details?: unknown) => {
  const timestamp = new Date().toISOString();
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CLAIM-SUBSCRIPTION][${timestamp}] ${step}${detailsStr}`);
};

const logError = (step: string, error: unknown, context?: unknown) => {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : String(error);
  console.error(`[CLAIM-SUBSCRIPTION][${timestamp}] ERROR in ${step}:`, JSON.stringify({
    message: errorMessage,
    context,
  }));
};

const generateCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const getVerificationEmailContent = (code: string): { subject: string; html: string } => {
  const baseStyles = `
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  `;

  const codeDisplay = `
    <div style="background: #f4f4f5; border-radius: 8px; padding: 20px; display: inline-block; margin: 16px 0;">
      <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #18181b; font-family: monospace;">${code}</span>
    </div>
  `;

  return {
    subject: "Verify your Pittch email",
    html: `
      <div style="${baseStyles} max-width: 400px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 40px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <h1 style="color: #18181b; font-size: 24px; font-weight: 600; margin: 0 0 8px 0;">Almost there!</h1>
          <p style="color: #71717a; font-size: 14px; margin: 0;">Verify your email to activate your subscription</p>
        </div>
        <div style="text-align: center; margin-bottom: 32px;">
          <p style="color: #52525b; font-size: 14px; margin: 0 0 16px 0;">Enter this 6-digit code to complete your account setup:</p>
          ${codeDisplay}
        </div>
        <div style="text-align: center; border-top: 1px solid #e4e4e7; padding-top: 24px;">
          <p style="color: #a1a1aa; font-size: 12px; margin: 0;">This code expires in 10 minutes.</p>
        </div>
      </div>
    `,
  };
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2023-10-16",
  });

  // Helper function to reliably find user by email (handles pagination)
  const findUserByEmail = async (email: string) => {
    const normalizedEmail = email.toLowerCase();
    let page = 1;
    const perPage = 1000;
    
    while (true) {
      const { data, error } = await supabaseClient.auth.admin.listUsers({
        page,
        perPage,
      });
      
      if (error || !data?.users?.length) {
        break;
      }
      
      const found = data.users.find(u => u.email?.toLowerCase() === normalizedEmail);
      if (found) {
        return found;
      }
      
      // If we got fewer users than perPage, we've reached the end
      if (data.users.length < perPage) {
        break;
      }
      
      page++;
    }
    
    return null;
  };

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "get";
    const sessionId = url.searchParams.get("session_id");

    // GET: Fetch pending subscription details by session_id
    if (req.method === "GET" || action === "get") {
      if (!sessionId) {
        return new Response(JSON.stringify({ error: "Missing session_id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Fetching pending subscription", { sessionId });

      const { data: pending, error: pendingError } = await supabaseClient
        .from("pending_subscriptions")
        .select("*")
        .eq("stripe_checkout_session_id", sessionId)
        .eq("status", "pending")
        .single();

      if (pendingError || !pending) {
        logError("pending_not_found", pendingError, { sessionId });
        return new Response(JSON.stringify({ 
          error: "Subscription not found or already claimed",
          valid: false 
        }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check if expired
      if (new Date(pending.expires_at) < new Date()) {
        logStep("Pending subscription expired", { sessionId, expiresAt: pending.expires_at });
        return new Response(JSON.stringify({ 
          error: "This subscription link has expired",
          valid: false 
        }), {
          status: 410,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check if email already has an account (with proper pagination)
      const existingUser = await findUserByEmail(pending.email);

      if (existingUser) {
        logStep("User already exists for this email", { email: pending.email });
        return new Response(JSON.stringify({ 
          error: "An account already exists with this email. Please login instead.",
          valid: false,
          userExists: true 
        }), {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Pending subscription found", { email: pending.email, plan: pending.plan });

      return new Response(JSON.stringify({
        valid: true,
        email: pending.email,
        plan: pending.plan,
        couponCode: pending.coupon_code,
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // POST: Handle signup or verification
    const body = await req.json();

    if (action === "signup") {
      // Create account and send verification code
      const { session_id, full_name, password } = body;

      if (!session_id || !full_name || !password) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Processing signup", { sessionId: session_id });

      // Get pending subscription
      const { data: pending, error: pendingError } = await supabaseClient
        .from("pending_subscriptions")
        .select("*")
        .eq("stripe_checkout_session_id", session_id)
        .eq("status", "pending")
        .single();

      if (pendingError || !pending) {
        return new Response(JSON.stringify({ error: "Invalid or expired session" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check expiration
      if (new Date(pending.expires_at) < new Date()) {
        return new Response(JSON.stringify({ error: "This subscription link has expired" }), {
          status: 410,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check if user already exists (with proper pagination)
      const existingUser = await findUserByEmail(pending.email);

      if (existingUser) {
        return new Response(JSON.stringify({ 
          error: "An account already exists with this email",
          userExists: true 
        }), {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Create user account (not confirmed yet)
      const { data: newUser, error: createError } = await supabaseClient.auth.admin.createUser({
        email: pending.email,
        password: password,
        email_confirm: false, // Require email verification
        user_metadata: {
          full_name: full_name,
        },
      });

      if (createError) {
        logError("user_creation", createError, { email: pending.email });
        return new Response(JSON.stringify({ error: "Failed to create account: " + createError.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("User created", { userId: newUser.user.id, email: pending.email });

      // Generate and store verification code
      const code = generateCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

      const { error: codeError } = await supabaseClient
        .from("email_verifications")
        .insert({
          email: pending.email.toLowerCase(),
          code: code,
          type: "claim_subscription",
          expires_at: expiresAt,
        });

      if (codeError) {
        logError("verification_code_insert", codeError, { email: pending.email });
      }

      // Send verification email
      const emailContent = getVerificationEmailContent(code);
      const { data: emailData, error: emailError } = await resend.emails.send({
        from: "Pittch <noreply@pittch.ai>",
        to: [pending.email],
        subject: emailContent.subject,
        html: emailContent.html,
      });

      if (emailError) {
        logError("verification_email_send", emailError, { email: pending.email });
        return new Response(JSON.stringify({ 
          error: "Failed to send verification email. Please try again.",
          details: emailError.message
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Verification email sent", { email: pending.email, resendId: emailData?.id });

      return new Response(JSON.stringify({ 
        success: true, 
        message: "Account created. Please check your email for verification code.",
        userId: newUser.user.id 
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify") {
      // Verify code and apply subscription
      const { session_id, code } = body;

      if (!session_id || !code) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Verifying code", { sessionId: session_id });

      // Get pending subscription
      const { data: pending, error: pendingError } = await supabaseClient
        .from("pending_subscriptions")
        .select("*")
        .eq("stripe_checkout_session_id", session_id)
        .eq("status", "pending")
        .single();

      if (pendingError || !pending) {
        return new Response(JSON.stringify({ error: "Invalid session" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Verify code
      const now = new Date().toISOString();
      const { data: verification, error: verifyError } = await supabaseClient
        .from("email_verifications")
        .select("*")
        .eq("email", pending.email.toLowerCase())
        .eq("code", code)
        .eq("type", "claim_subscription")
        .is("verified_at", null)
        .gt("expires_at", now)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (verifyError || !verification) {
        logError("verification_failed", verifyError, { email: pending.email, code });
        return new Response(JSON.stringify({ error: "Invalid or expired code" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Mark verification as used
      await supabaseClient
        .from("email_verifications")
        .update({ verified_at: now })
        .eq("id", verification.id);

      // Find the user (with proper pagination)
      const user = await findUserByEmail(pending.email);

      if (!user) {
        logError("user_not_found_after_verify", new Error("User not found"), { email: pending.email });
        return new Response(JSON.stringify({ error: "User not found" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Confirm email in Supabase Auth
      const { error: confirmError } = await supabaseClient.auth.admin.updateUserById(user.id, {
        email_confirm: true,
      });

      if (confirmError) {
        logError("email_confirm", confirmError, { userId: user.id });
      }

      logStep("Email confirmed", { userId: user.id });

      // Get subscription details from Stripe
      let subscription;
      try {
        subscription = await stripe.subscriptions.retrieve(pending.stripe_subscription_id);
        logStep("Stripe subscription retrieved", { 
          subscriptionId: pending.stripe_subscription_id,
          status: subscription.status,
          periodStart: subscription.current_period_start,
          periodEnd: subscription.current_period_end
        });
      } catch (stripeError: any) {
        logError("stripe_subscription_retrieve", stripeError, { subscriptionId: pending.stripe_subscription_id });
        return new Response(JSON.stringify({ error: "Failed to retrieve subscription from Stripe" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const productId = subscription.items.data[0]?.price?.product as string;
      const detectedPlan = PRODUCT_TO_PLAN[productId] || pending.plan || "growth";
      const limits = PLAN_LIMITS[detectedPlan] || PLAN_LIMITS.growth;

      // Safely parse billing period dates
      const billingStart = subscription.current_period_start 
        ? new Date(subscription.current_period_start * 1000).toISOString() 
        : null;
      const billingEnd = subscription.current_period_end 
        ? new Date(subscription.current_period_end * 1000).toISOString() 
        : null;

      // Apply subscription to user
      const { error: subError } = await supabaseClient
        .from("subscriptions")
        .update({
          plan: detectedPlan,
          status: subscription.status,
          access_status: 'active',
          is_trial: false,  // Always false - trials phased out, Stripe trialing is just billing period
          stripe_customer_id: pending.stripe_customer_id,
          stripe_subscription_id: pending.stripe_subscription_id,
          billing_period_start: billingStart,
          billing_period_end: billingEnd,
          cancel_at_period_end: subscription.cancel_at_period_end ?? false,
          contacts_limit: limits.contacts,
          contacts_used: 0,
          emails_limit: limits.emails,
          emails_used: 0,
          emails_daily_limit: limits.emailsDaily,
          emails_daily_used: 0,
          ai_credits_limit: limits.aiCredits,
          ai_credits_used: 0,
          unlocks_limit: limits.unlocks,
          unlocks_used: 0,
          unlocks_daily_limit: limits.unlocksDaily,
          unlocks_daily_used: 0,
        })
        .eq("user_id", user.id);

      if (subError) {
        logError("subscription_update", subError, { userId: user.id });
        return new Response(JSON.stringify({ error: "Failed to apply subscription" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Subscription applied", { userId: user.id, plan: detectedPlan });

      // Mark pending subscription as claimed
      await supabaseClient
        .from("pending_subscriptions")
        .update({
          status: 'claimed',
          claimed_by_user_id: user.id,
          claimed_at: now,
        })
        .eq("id", pending.id);

      logStep("Pending subscription marked as claimed", { pendingId: pending.id });

      return new Response(JSON.stringify({ 
        success: true, 
        message: "Account verified and subscription activated!",
        email: pending.email,
        plan: detectedPlan,
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "resend") {
      // Resend verification code
      const { session_id } = body;

      if (!session_id) {
        return new Response(JSON.stringify({ error: "Missing session_id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get pending subscription
      const { data: pending, error: pendingError } = await supabaseClient
        .from("pending_subscriptions")
        .select("*")
        .eq("stripe_checkout_session_id", session_id)
        .eq("status", "pending")
        .single();

      if (pendingError || !pending) {
        return new Response(JSON.stringify({ error: "Invalid session" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Generate new code
      const code = generateCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      await supabaseClient
        .from("email_verifications")
        .insert({
          email: pending.email.toLowerCase(),
          code: code,
          type: "claim_subscription",
          expires_at: expiresAt,
        });

      // Send email
      const emailContent = getVerificationEmailContent(code);
      const { data: emailData, error: emailError } = await resend.emails.send({
        from: "Pittch <noreply@pittch.ai>",
        to: [pending.email],
        subject: emailContent.subject,
        html: emailContent.html,
      });

      if (emailError) {
        logError("resend_email_send", emailError, { email: pending.email });
        return new Response(JSON.stringify({ 
          error: "Failed to send verification email",
          details: emailError.message 
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      logStep("Verification code resent", { email: pending.email, resendId: emailData?.id, code });

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    logError("unhandled", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
