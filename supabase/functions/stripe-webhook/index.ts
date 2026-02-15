import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

// Product IDs mapping - actual Stripe product IDs
const PRODUCT_TO_PLAN: Record<string, string> = {
  // NEW pricing products (Jan 2026 - updated)
  "prod_TmSa3UmZAQUqsd": "growth",  // Pittch Growth Monthly ($35)
  "prod_TmSa2HYCaoLnI8": "growth",  // Pittch Growth Annual ($294)
  "prod_TmSbJBsPMZZh9V": "pro",     // Pittch Pro Monthly ($95)
  "prod_TmSd3DHty80TUP": "pro",     // Pittch Pro Annual ($798)
  // Starter plan (exclusive to /get-started)
  "prod_TqPMKRQYGhBzCX": "starter", // Pittch Starter Monthly ($35)
  // Previous products (keep for existing subscribers)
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
  starter: { contacts: 1000, emails: 1000, emailsDaily: 100, aiCredits: 500, unlocks: 1000, unlocksDaily: 100 },
};

// Starter trial limits (first 72 hours - strictly enforced)
const STARTER_TRIAL_LIMITS = {
  contacts: 10,
  emails: 10,
  emailsDaily: 10,
  aiCredits: 10,
  unlocks: 10,
  unlocksDaily: 10,
};

// Free plan limits
const FREE_LIMITS = {
  contacts: 0,
  emails: 0,
  emailsDaily: 0,
  aiCredits: 0,
  unlocks: 0,
  unlocksDaily: 0,
};

const logStep = (step: string, details?: any) => {
  const timestamp = new Date().toISOString();
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK][${timestamp}] ${step}${detailsStr}`);
};

const logError = (step: string, error: unknown, context?: any) => {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;
  console.error(`[STRIPE-WEBHOOK][${timestamp}] ERROR in ${step}:`, JSON.stringify({
    message: errorMessage,
    stack: errorStack,
    context,
  }));
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    logStep("Webhook received", { method: req.method });

    const body = await req.text();
    const signature = req.headers.get("stripe-signature");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

    let event: Stripe.Event;

    if (webhookSecret && signature) {
      try {
        event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
        logStep("Webhook signature verified", { eventId: event.id });
      } catch (err) {
        logError("signature_verification", err, { signatureLength: signature?.length });
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      event = JSON.parse(body);
      logStep("Processing webhook without signature verification (dev mode)", { hasSecret: !!webhookSecret, hasSignature: !!signature });
    }

    logStep("Event received", { type: event.type, eventId: event.id });

    // IDEMPOTENCY: Check if we've already processed this event
    const { error: insertError } = await supabaseClient
      .from("billing_events")
      .insert({
        stripe_event_id: event.id,
        event_type: event.type,
        payload: event.data.object,
      });

    if (insertError) {
      if (insertError.code === "23505") {
        // Duplicate event - already processed
        logStep("Duplicate event skipped (idempotency)", { eventId: event.id });
        return new Response(JSON.stringify({ received: true, skipped: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }
      logError("billing_event_insert", insertError, { eventId: event.id });
    }

    // Helper function to get user by Stripe customer ID or email
    const getUserByStripeCustomer = async (customerId: string) => {
      logStep("Looking up user by Stripe customer", { customerId });
      
      // First check if we have a subscription with this customer ID
      const { data: existingSub, error: subError } = await supabaseClient
        .from("subscriptions")
        .select("user_id")
        .eq("stripe_customer_id", customerId)
        .single();

      if (subError && subError.code !== "PGRST116") {
        logError("subscription_lookup", subError, { customerId });
      }

      if (existingSub?.user_id) {
        const { data: userData, error: userError } = await supabaseClient.auth.admin.getUserById(existingSub.user_id);
        if (userError) {
          logError("user_lookup_by_id", userError, { userId: existingSub.user_id });
        }
        if (userData?.user) {
          logStep("Found user by subscription customer ID", { userId: userData.user.id, email: userData.user.email });
          return { user: userData.user };
        }
      }

      // Fallback: Look up by customer email
      logStep("Falling back to customer email lookup", { customerId });
      const customer = await stripe.customers.retrieve(customerId);
      if (customer.deleted) {
        logError("customer_deleted", new Error("Customer has been deleted"), { customerId });
        throw new Error("Customer has been deleted");
      }
      const customerEmail = (customer as Stripe.Customer).email;
      if (!customerEmail) {
        logError("no_customer_email", new Error("Customer has no email"), { customerId });
        throw new Error("Customer has no email");
      }
      
      logStep("Looking up user by email", { email: customerEmail });
      const { data: users, error: listError } = await supabaseClient.auth.admin.listUsers();
      if (listError) {
        logError("list_users", listError, { email: customerEmail });
        throw listError;
      }
      
      const user = users.users.find(u => u.email === customerEmail);
      if (!user) {
        logError("user_not_found", new Error(`No user found with email: ${customerEmail}`), { email: customerEmail });
        throw new Error(`No user found with email: ${customerEmail}`);
      }
      
      logStep("Found user by email", { userId: user.id, email: customerEmail });
      return { user };
    };

    // Handle checkout.session.completed
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      logStep("Processing checkout.session.completed", { 
        sessionId: session.id, 
        metadata: session.metadata,
        customerId: session.customer,
        subscriptionId: session.subscription
      });

      // Check if this is a credit purchase
      if (session.metadata?.type === "credit_purchase") {
        const userId = session.metadata.user_id;
        const creditsAmount = parseInt(session.metadata.credits_amount || "0", 10);
        
        logStep("Credit purchase detected", { userId, creditsAmount });
        
        if (userId && creditsAmount > 0) {
          // Get current ai_credits_limit and add purchased credits
          const { data: currentSub, error: fetchError } = await supabaseClient
            .from("subscriptions")
            .select("ai_credits_limit, ai_credits_used")
            .eq("user_id", userId)
            .single();
          
          if (fetchError) {
            logError("credit_purchase_fetch", fetchError, { userId });
          } else {
            const currentLimit = currentSub.ai_credits_limit || 0;
            const newLimit = currentLimit + creditsAmount;
            
            logStep("Adding credits", { userId, currentLimit, creditsAmount, newLimit });
            
            const { error: updateError } = await supabaseClient
              .from("subscriptions")
              .update({ ai_credits_limit: newLimit })
              .eq("user_id", userId);
            
            if (updateError) {
              logError("credit_purchase_update", updateError, { userId, newLimit });
            } else {
              logStep("Credits added successfully", { userId, creditsAmount, newLimit });
            }
          }
        } else {
          logStep("Invalid credit purchase data", { userId, creditsAmount });
        }
      } else {
        // Handle regular subscription checkout
        const userId = session.client_reference_id || session.metadata?.supabase_user_id;
        const stripeCustomerId = session.customer as string;
        const stripeSubscriptionId = session.subscription as string;

        logStep("Processing subscription checkout", { 
          userId, 
          stripeCustomerId, 
          stripeSubscriptionId,
          hasClientReferenceId: !!session.client_reference_id,
          hasMetadataUserId: !!session.metadata?.supabase_user_id
        });

        if (userId && stripeCustomerId) {
          // User exists - update their subscription
          const { error: billingUpdateError } = await supabaseClient
            .from("billing_events")
            .update({
              customer_id: stripeCustomerId,
              subscription_id: stripeSubscriptionId,
            })
            .eq("stripe_event_id", event.id);

          if (billingUpdateError) {
            logError("billing_event_update", billingUpdateError, { eventId: event.id });
          }

          // Save customer and subscription IDs to subscriptions table
          const { error: updateError } = await supabaseClient
            .from("subscriptions")
            .update({
              stripe_customer_id: stripeCustomerId,
              stripe_subscription_id: stripeSubscriptionId,
            })
            .eq("user_id", userId);

          if (updateError) {
            logError("subscription_ids_update", updateError, { userId, stripeCustomerId, stripeSubscriptionId });
          } else {
            logStep("Customer/subscription IDs saved", { userId, stripeCustomerId, stripeSubscriptionId });
          }
        } else if (stripeCustomerId && stripeSubscriptionId) {
          // NO USER FOUND - Store as pending subscription for later claiming
          logStep("No userId found - storing as pending subscription", { 
            stripeCustomerId, 
            stripeSubscriptionId,
            sessionId: session.id
          });

          try {
            // Get customer email from Stripe
            const customer = await stripe.customers.retrieve(stripeCustomerId);
            if (customer.deleted) {
              logError("pending_sub_customer_deleted", new Error("Customer deleted"), { stripeCustomerId });
            } else {
              const customerEmail = (customer as Stripe.Customer).email;
              
              if (customerEmail) {
                // Get subscription details to determine plan
                const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
                const productId = subscription.items.data[0]?.price?.product as string;
                const detectedPlan = PRODUCT_TO_PLAN[productId] || "growth";
                
                // Get coupon info if any
                let couponCode = null;
                if (session.total_details?.breakdown?.discounts) {
                  const discounts = session.total_details.breakdown.discounts;
                  if (discounts.length > 0 && discounts[0].discount?.coupon?.name) {
                    couponCode = discounts[0].discount.coupon.name;
                  }
                }

                // Store pending subscription
                const { error: pendingError } = await supabaseClient
                  .from("pending_subscriptions")
                  .insert({
                    email: customerEmail.toLowerCase(),
                    stripe_customer_id: stripeCustomerId,
                    stripe_subscription_id: stripeSubscriptionId,
                    stripe_checkout_session_id: session.id,
                    plan: detectedPlan,
                    status: 'pending',
                    payment_amount: session.amount_total,
                    coupon_code: couponCode,
                  });

                if (pendingError) {
                  logError("pending_subscription_insert", pendingError, { email: customerEmail, stripeCustomerId });
                } else {
                  logStep("Pending subscription stored successfully", { 
                    email: customerEmail, 
                    plan: detectedPlan, 
                    sessionId: session.id,
                    couponCode 
                  });
                }
              } else {
                logError("pending_sub_no_email", new Error("Customer has no email"), { stripeCustomerId });
              }
            }
          } catch (pendingSubError) {
            logError("pending_subscription_processing", pendingSubError, { stripeCustomerId, stripeSubscriptionId });
          }
        } else {
          logStep("Missing both userId and customerId for subscription checkout", { 
            hasUserId: !!userId, 
            hasCustomerId: !!stripeCustomerId 
          });
        }
      }
    }

    // Handle subscription created/updated
    if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated") {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      logStep("Processing subscription event", { 
        eventType: event.type,
        subscriptionId: subscription.id,
        status: subscription.status,
        customerId 
      });

      try {
        const { user } = await getUserByStripeCustomer(customerId);

        logStep("Subscription update for user", { 
          userId: user.id,
          email: user.email,
          status: subscription.status,
          trialEnd: subscription.trial_end,
          currentPeriodEnd: subscription.current_period_end
        });

        // Update billing event
        const { error: billingUpdateError } = await supabaseClient
          .from("billing_events")
          .update({
            customer_id: customerId,
            subscription_id: subscription.id,
          })
          .eq("stripe_event_id", event.id);

        if (billingUpdateError) {
          logError("billing_event_update", billingUpdateError, { eventId: event.id });
        }

        // Determine plan from product ID
        const productId = subscription.items.data[0]?.price?.product as string;
        const detectedPlan = PRODUCT_TO_PLAN[productId] || "growth";
        
        if (!PRODUCT_TO_PLAN[productId]) {
          logStep("Unknown product ID, defaulting to growth", { productId, knownProducts: Object.keys(PRODUCT_TO_PLAN) });
        }
        
        // Determine access and limits based on subscription status
        const isTrial = subscription.status === "trialing";
        const isActive = subscription.status === "active";
        const hasAccess = isTrial || isActive;

        let accessStatus = "pending_subscription";
        let planName = "free";
        let limits = FREE_LIMITS;

        if (isTrial) {
          // Stripe trialing status = subscription in trial period
          accessStatus = "active";
          planName = detectedPlan;
          
          // CRITICAL: Starter plan has restricted trial limits
          if (detectedPlan === "starter") {
            limits = STARTER_TRIAL_LIMITS;
            logStep("Starter trial - applying RESTRICTED limits", { productId, detectedPlan, limits });
          } else {
            limits = PLAN_LIMITS[detectedPlan] || PLAN_LIMITS.growth;
            logStep("Trialing subscription - applying plan limits", { productId, detectedPlan, limits });
          }
        } else if (isActive) {
          accessStatus = "active";
          planName = detectedPlan;
          limits = PLAN_LIMITS[detectedPlan] || PLAN_LIMITS.growth;
          logStep("Active subscription - applying full plan limits", { productId, detectedPlan, limits });
        } else if (subscription.status === "past_due") {
          accessStatus = "payment_failed";
          planName = detectedPlan;
          limits = PLAN_LIMITS[detectedPlan] || PLAN_LIMITS.growth;
          logStep("Past due subscription", { productId, detectedPlan });
        } else if (subscription.status === "canceled" || subscription.status === "unpaid") {
          accessStatus = "pending_subscription";
          planName = "free";
          limits = FREE_LIMITS;
          logStep("Canceled/unpaid subscription", { status: subscription.status });
        }

        const updateData: Record<string, any> = {
          plan: planName,
          status: subscription.status,
          access_status: accessStatus,
          is_trial: isTrial,
          stripe_subscription_id: subscription.id,
          stripe_customer_id: customerId,
          billing_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          billing_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          cancel_at_period_end: subscription.cancel_at_period_end,
          contacts_limit: limits.contacts,
          emails_limit: limits.emails,
          emails_daily_limit: limits.emailsDaily,
          ai_credits_limit: limits.aiCredits,
          unlocks_limit: limits.unlocks,
          unlocks_daily_limit: limits.unlocksDaily,
        };

        // Set trial_ends_at if trialing
        if (subscription.trial_end) {
          updateData.trial_ends_at = new Date(subscription.trial_end * 1000).toISOString();
        }

        // Reset usage counters when transitioning from trialing to active
        if (isActive && !isTrial) {
          updateData.contacts_used = 0;
          updateData.emails_used = 0;
          updateData.emails_daily_used = 0;
          updateData.emails_daily_reset_at = new Date().toISOString();
          updateData.ai_credits_used = 0;
          updateData.unlocks_used = 0;
          updateData.unlocks_daily_used = 0;
          updateData.unlocks_daily_reset_at = new Date().toISOString();
          logStep("Trialing→Active transition: resetting usage counters");
        }

        logStep("Updating subscription record", { userId: user.id, updateFields: Object.keys(updateData) });
        
        const { error: updateError } = await supabaseClient
          .from("subscriptions")
          .update(updateData)
          .eq("user_id", user.id);

        if (updateError) {
          logError("subscription_update", updateError, { userId: user.id, updateData });
          throw updateError;
        }

        logStep("Subscription updated successfully", { 
          userId: user.id, 
          accessStatus, 
          planName, 
          isTrial,
          limits
        });
      } catch (error) {
        logError("subscription_event_processing", error, { 
          eventType: event.type, 
          subscriptionId: subscription.id, 
          customerId 
        });
      }
    }

    // Handle subscription deleted (canceled)
    if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      logStep("Processing subscription deletion", { subscriptionId: subscription.id, customerId });

      try {
        const { user } = await getUserByStripeCustomer(customerId);

        logStep("Revoking access for user", { userId: user.id, email: user.email });

        const { error: updateError } = await supabaseClient
          .from("subscriptions")
          .update({
            plan: 'free',
            status: 'canceled',
            access_status: 'pending_subscription',
            is_trial: false,
            trial_ends_at: null,
            stripe_subscription_id: null,
            stripe_price_id: null,
            cancel_at_period_end: false,
            contacts_limit: 0,
            emails_limit: 0,
            emails_daily_limit: 0,
            ai_credits_limit: 0,
            unlocks_limit: 0,
            unlocks_daily_limit: 0,
          })
          .eq("user_id", user.id);

        if (updateError) {
          logError("subscription_deletion_update", updateError, { userId: user.id });
          throw updateError;
        }

        logStep("Subscription canceled - access revoked", { userId: user.id });
      } catch (error) {
        logError("subscription_deletion_processing", error, { 
          subscriptionId: subscription.id, 
          customerId 
        });
      }
    }

    // Handle invoice payment failed
    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      logStep("Processing payment failure", { 
        invoiceId: invoice.id, 
        customerId,
        amountDue: invoice.amount_due,
        attemptCount: invoice.attempt_count
      });

      try {
        const { user } = await getUserByStripeCustomer(customerId);

        logStep("Setting payment_failed status for user", { userId: user.id, email: user.email });

        const { error: updateError } = await supabaseClient
          .from("subscriptions")
          .update({
            access_status: 'payment_failed',
          })
          .eq("user_id", user.id);

        if (updateError) {
          logError("payment_failed_update", updateError, { userId: user.id });
          throw updateError;
        }

        logStep("Access status set to payment_failed", { userId: user.id });
      } catch (error) {
        logError("payment_failure_processing", error, { 
          invoiceId: invoice.id, 
          customerId 
        });
      }
    }

    // Handle invoice paid - restore access
    if (event.type === "invoice.paid") {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;
      const subscriptionId = invoice.subscription as string;

      logStep("Processing successful payment", { 
        invoiceId: invoice.id, 
        customerId, 
        subscriptionId,
        amountPaid: invoice.amount_paid
      });

      if (subscriptionId) {
        try {
          const { user } = await getUserByStripeCustomer(customerId);
          const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);

          logStep("Retrieved subscription for paid invoice", { 
            userId: user.id, 
            status: stripeSubscription.status,
            currentPeriodEnd: stripeSubscription.current_period_end
          });

          // Determine plan from product ID
          const productId = stripeSubscription.items.data[0]?.price?.product as string;
          const detectedPlan = PRODUCT_TO_PLAN[productId] || "growth";
          
          const isTrial = stripeSubscription.status === "trialing";
          const limits = PLAN_LIMITS[detectedPlan] || PLAN_LIMITS.growth;

          logStep("Invoice paid - restoring access", { isTrial, productId, detectedPlan, limits });

          const { error: updateError } = await supabaseClient
            .from("subscriptions")
            .update({
              plan: detectedPlan,
              status: stripeSubscription.status,
              access_status: 'active',
              is_trial: isTrial,
              billing_period_end: new Date(stripeSubscription.current_period_end * 1000).toISOString(),
              contacts_limit: limits.contacts,
              emails_limit: limits.emails,
              emails_daily_limit: limits.emailsDaily,
              ai_credits_limit: limits.aiCredits,
              unlocks_limit: limits.unlocks,
              unlocks_daily_limit: limits.unlocksDaily,
            })
            .eq("user_id", user.id);

          if (updateError) {
            logError("invoice_paid_update", updateError, { userId: user.id });
            throw updateError;
          }

          logStep("Payment confirmed - access restored", { userId: user.id, isTrial, limits, detectedPlan });
        } catch (error) {
          logError("invoice_paid_processing", error, { 
            invoiceId: invoice.id, 
            customerId, 
            subscriptionId 
          });
        }
      } else {
        logStep("Invoice paid but no subscription ID", { invoiceId: invoice.id });
      }
    }

    logStep("Webhook processing complete", { eventType: event.type, eventId: event.id });

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    logError("unhandled", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
