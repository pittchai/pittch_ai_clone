import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, ChevronDown } from "lucide-react";
import Logo from "@/components/Logo";
import { PricingCard, growthFeatures, growthLimits, proFeatures, proLimits } from "@/components/pricing/PricingCard";
import { PLANS, PROMO_CONFIG, getPromoNote, type Plan, type BillingInterval } from "@/config/pricing";
import { captureUtmParams } from "@/lib/utm-tracking";

// Grace period constants (must match SubscriptionGuard)
const CHECKOUT_GRACE_KEY = 'pittch_checkout_grace';
const GRACE_PERIOD_MS = 30000;

const Subscribe = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { loading: subscriptionLoading, hasActiveAccess, isPaid, usage, limits, refetch } = useSubscription();
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("monthly");
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [verifyingSubscription, setVerifyingSubscription] = useState(true);

  // Capture UTM params on page load
  useEffect(() => {
    captureUtmParams();
  }, []);

  // If in grace period (just came from checkout), redirect back to dashboard
  useEffect(() => {
    const graceTimestamp = localStorage.getItem(CHECKOUT_GRACE_KEY);
    if (graceTimestamp) {
      const inGrace = Date.now() - parseInt(graceTimestamp, 10) < GRACE_PERIOD_MS;
      if (inGrace) {
        console.log('[Subscribe] In grace period, redirecting to brands');
        navigate("/brands", { replace: true });
      }
    }
  }, [navigate]);

  // Handle canceled checkout (success now goes to /checkout-success)
  useEffect(() => {
    const canceled = searchParams.get("canceled");
    if (canceled === "true") {
      toast.info("Checkout was canceled.");
    }
  }, [searchParams]);

  // Force verify subscription status directly with Stripe before showing pricing
  useEffect(() => {
    const verifyWithStripe = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setVerifyingSubscription(false);
          return;
        }
        
        console.log('[Subscribe] Forcing Stripe subscription verification...');
        const { data, error } = await supabase.functions.invoke('check-subscription');
        
        if (error) {
          console.error('[Subscribe] Stripe verification error:', error);
          setVerifyingSubscription(false);
          return;
        }
        
        console.log('[Subscribe] Stripe verification result:', data);
        
        // If Stripe confirms active subscription, redirect immediately
        if (data?.subscribed === true) {
          console.log('[Subscribe] User has active Stripe subscription, refreshing context and redirecting');
          await refetch();
          navigate("/brands", { replace: true });
          return;
        }
        
        setVerifyingSubscription(false);
      } catch (err) {
        console.error('[Subscribe] Verification error:', err);
        setVerifyingSubscription(false);
      }
    };
    
    verifyWithStripe();
  }, [navigate]);

  // Redirect if user already has active access (paid OR free plan)
  useEffect(() => {
    if (!subscriptionLoading && !verifyingSubscription && hasActiveAccess) {
      console.log('[Subscribe] Context shows active access, redirecting to brands');
      navigate("/brands", { replace: true });
    }
  }, [subscriptionLoading, verifyingSubscription, hasActiveAccess, navigate]);

  // Check if user is logged in and has completed onboarding
  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        navigate("/auth", { replace: true });
        return;
      }

      // Check if onboarding is completed and get signup source + landing page
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_completed, signup_source, landing_page")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!profile?.onboarding_completed) {
        navigate("/onboarding", { replace: true });
        return;
      }

      // If user signed up via get-started (check both signup_source AND landing_page for legacy users)
      const isGetStartedUser = profile?.signup_source === "get_started" || profile?.landing_page === "/get-started";
      
      if (isGetStartedUser) {
        const { data: sub } = await supabase
          .from("subscriptions")
          .select("plan, access_status")
          .eq("user_id", session.user.id)
          .maybeSingle();
        
        // If they're still pending, activate their free plan now (handles failed activations)
        if (sub?.access_status === "pending_subscription" || sub?.plan === "pending") {
          console.log('[Subscribe] Get-started user with pending status, auto-activating free plan');
          await supabase
            .from("subscriptions")
            .update({
              plan: 'free',
              access_status: 'active',
              ai_credits_limit: 10
            })
            .eq("user_id", session.user.id);
          
          navigate("/brands", { replace: true });
          return;
        }
        
        if (sub?.access_status === "active") {
          console.log('[Subscribe] Get-started user with active plan, redirecting to brands');
          navigate("/brands", { replace: true });
          return;
        }
      }

      setIsReady(true);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth", { replace: true });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [navigate]);

  const handleCheckout = async (plan: Plan) => {
    if (checkoutLoading) return;

    setCheckoutLoading(plan);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        toast.error("Please sign in to subscribe");
        navigate("/auth");
        return;
      }

      // Always use edge function - this locks email to user's account
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { plan, interval: billingInterval },
      });

      if (error) {
        console.error("Checkout edge function error:", error);
        // Provide user-friendly error messages
        const errorMessage = error.message?.toLowerCase() || "";
        if (errorMessage.includes("not authenticated") || errorMessage.includes("no authorization")) {
          toast.error("Your session expired. Please sign in again.");
          navigate("/auth");
          return;
        } else if (errorMessage.includes("stripe") || errorMessage.includes("payment")) {
          toast.error("Payment system is temporarily unavailable. Please try again in a moment.");
        } else if (errorMessage.includes("network") || errorMessage.includes("fetch")) {
          toast.error("Network error. Please check your connection and try again.");
        } else {
          toast.error("Something went wrong. Please try again or contact support.");
        }
        setCheckoutLoading(null);
        return;
      }

      if (data?.error) {
        console.error("Checkout data error:", data.error);
        // Handle already_subscribed error specifically
        if (data.error === 'already_subscribed') {
          toast.success("You already have an active subscription!");
          navigate("/brands", { replace: true });
          return;
        }
        toast.error(data.message || "Unable to start checkout. Please try again.");
        setCheckoutLoading(null);
        return;
      }

      if (data?.url) {
        // Store selected plan for Meta Pixel tracking on success
        localStorage.setItem('pittch_checkout_plan', JSON.stringify({ 
          plan, 
          interval: billingInterval,
          value: getPromoPrice(plan)
        }));
        window.location.assign(data.url);
      } else {
        toast.error("Unable to start checkout. Please try again.");
        setCheckoutLoading(null);
      }
    } catch (error: any) {
      console.error("Checkout unexpected error:", error);
      toast.error("Something went wrong. Please try again or contact support.");
      setCheckoutLoading(null);
    }
  };

  // Get promo prices based on billing interval
  const getPromoPrice = (plan: Plan) => {
    const pricing = PLANS[plan].pricing;
    return billingInterval === "monthly" 
      ? pricing.promoMonthly 
      : pricing.promoAnnualMonthly * 12;
  };

  const getPromoNoteForPlan = (plan: Plan) => {
    return getPromoNote(plan, billingInterval);
  };
  if (!isReady || subscriptionLoading || verifyingSubscription) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDF8F3] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        {verifyingSubscription && (
          <p className="text-sm text-gray-500">Verifying subscription status...</p>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF8F3] py-8 sm:py-12 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12">
          <div className="flex justify-center mb-4 sm:mb-6">
            <Logo size="lg" />
          </div>
          
          {/* Promotional Chip */}
          {PROMO_CONFIG.isActive && (
            <div className="inline-flex items-center gap-2 bg-[#FFF5F0] border border-primary/20 rounded-full px-4 py-2 mb-4">
              <span className="text-base">🎉</span>
              <span className="text-sm font-medium text-primary">
                {PROMO_CONFIG.discountPercent}% off your first month with code <span className="font-bold">{PROMO_CONFIG.code}</span>
              </span>
            </div>
          )}
          
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-3 sm:mb-4">
            Start Landing Brand Deals
          </h1>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto px-2">
            Access up to <span className="font-semibold text-gray-900">3,000 brand contacts</span> monthly. Thousands of creators are closing brand deals faster.
          </p>
        </div>

        {/* Billing Toggle */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 mb-8 sm:mb-10">
          <Label
            htmlFor="billing-toggle"
            className={`text-xs sm:text-sm font-medium ${billingInterval === "monthly" ? "text-gray-900" : "text-gray-500"}`}
          >
            Monthly
          </Label>
          <Switch
            id="billing-toggle"
            checked={billingInterval === "annual"}
            onCheckedChange={(checked) => setBillingInterval(checked ? "annual" : "monthly")}
          />
          <Label
            htmlFor="billing-toggle"
            className={`text-xs sm:text-sm font-medium ${billingInterval === "annual" ? "text-gray-900" : "text-gray-500"}`}
          >
            Annual
            <span className="ml-1 sm:ml-2 text-[10px] sm:text-xs text-green-600 font-semibold">Save 30%</span>
          </Label>
        </div>

        <div className="grid md:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto">
          <PricingCard
            name={PLANS.growth.name}
            tagline="Everything you need to start landing brand deals with AI."
            monthlyPrice={PLANS.growth.pricing.monthly}
            annualMonthlyPrice={PLANS.growth.pricing.annualMonthly}
            annualTotalPrice={PLANS.growth.pricing.annual}
            annualSavings={PLANS.growth.pricing.annualSavings}
            billingInterval={billingInterval}
            features={growthFeatures}
            limits={growthLimits}
            isLoading={checkoutLoading === "growth"}
            onGetStarted={() => handleCheckout("growth")}
            variant="outline"
            promoPrice={billingInterval === "monthly" ? PLANS.growth.pricing.promoMonthly : PLANS.growth.pricing.annualMonthly * 12}
            promoLabel={billingInterval === "monthly" ? `${PROMO_CONFIG.discountPercent}% off` : "30% off"}
            promoNote={getPromoNoteForPlan("growth")}
          />

          <PricingCard
            name={PLANS.pro.name}
            tagline="Scale your brand partnerships with advanced automation."
            monthlyPrice={PLANS.pro.pricing.monthly}
            annualMonthlyPrice={PLANS.pro.pricing.annualMonthly}
            annualTotalPrice={PLANS.pro.pricing.annual}
            annualSavings={PLANS.pro.pricing.annualSavings}
            billingInterval={billingInterval}
            features={proFeatures}
            limits={proLimits}
            isPopular
            isLoading={checkoutLoading === "pro"}
            onGetStarted={() => handleCheckout("pro")}
            variant="primary"
            promoPrice={billingInterval === "monthly" ? PLANS.pro.pricing.promoMonthly : PLANS.pro.pricing.annualMonthly * 12}
            promoLabel={billingInterval === "monthly" ? `${PROMO_CONFIG.discountPercent}% off` : "30% off"}
            promoNote={getPromoNoteForPlan("pro")}
          />
        </div>

        {/* Footer note */}
        <p className="text-center text-sm text-gray-500 mt-8">
          Secure payment powered by Stripe. Cancel anytime from your account settings.
        </p>

        {/* Logout option */}
        <div className="text-center mt-6 pb-4">
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate("/auth", { replace: true });
            }}
            className="text-sm text-gray-400 hover:text-gray-600 underline underline-offset-2 transition-colors"
          >
            Log out and use a different account
          </button>
        </div>
      </div>
    </div>
  );
};

export default Subscribe;
