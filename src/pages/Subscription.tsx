import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { toast } from "sonner";
import UsageStats from "@/components/UsageStats";
import { PLANS, PROMO_CONFIG, type BillingInterval } from "@/config/pricing";

const Subscription = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("monthly");
  const { plan, limits, usage, refetch } = useSubscription();

  useEffect(() => {
    // Check for success/cancel from Stripe
    if (searchParams.get("success") === "true") {
      toast.success("Subscription activated! Checking status...");
      checkSubscriptionStatus();
    } else if (searchParams.get("canceled") === "true") {
      toast.info("Checkout was canceled");
    } else if (searchParams.get("credits_success") === "true") {
      const amount = searchParams.get("amount");
      toast.success(`${amount} AI credits added to your account!`);
      refetch();
    } else if (searchParams.get("credits_canceled") === "true") {
      toast.info("Credit purchase was canceled");
    }
  }, [searchParams]);

  const checkSubscriptionStatus = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (error) throw error;

      if (data?.subscribed) {
        toast.success(`You're now on the ${data.plan} plan!`);
        refetch();
      }
    } catch (error: any) {
      console.error("Error checking subscription:", error);
    }
  };

  const handleCheckout = async (selectedPlan: "growth" | "pro") => {
    setLoading(selectedPlan);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { plan: selectedPlan, interval: billingInterval },
      });

      if (error) throw error;

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error("Error creating checkout:", error);
      toast.error(error.message || "Failed to start checkout");
    } finally {
      setLoading(null);
    }
  };

  const handleManageSubscription = async () => {
    setLoading("manage");
    try {
      const { data, error } = await supabase.functions.invoke("customer-portal");

      if (error) throw error;

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error("Error opening portal:", error);
      toast.error(error.message || "Failed to open subscription management");
    } finally {
      setLoading(null);
    }
  };

  const isPaid = plan === "growth" || plan === "pro";

  // Use centralized pricing config
  const growthPricing = PLANS.growth.pricing;
  const proPricing = PLANS.pro.pricing;

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">Choose Your Plan</h1>
          <p className="text-sm sm:text-base text-gray-600">Upgrade to start landing brand deals</p>
        </div>

        {/* Billing Toggle */}
        <div className="flex justify-center">
          <div className="bg-gray-100 p-1 rounded-full inline-flex items-center gap-1">
            <button
              onClick={() => setBillingInterval("monthly")}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                billingInterval === "monthly" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingInterval("annual")}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
                billingInterval === "annual" ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Annual
              <Badge className="bg-primary text-primary-foreground border-0 text-xs">Save 30%</Badge>
            </button>
          </div>
        </div>

        {/* New Year Sale Banner */}
        {PROMO_CONFIG.isActive && (
          <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-sm sm:text-base font-medium text-gray-900">
              🎉 <span className="font-bold text-primary">{PROMO_CONFIG.discountPercent}% off</span> your first month with code{" "}
              <span className="font-mono bg-primary/10 px-2 py-0.5 rounded text-primary font-bold">{PROMO_CONFIG.code}</span>
            </p>
          </div>
        )}


        {/* Current Paid Status */}
        {isPaid && (
          <Card className="p-6 bg-white rounded-2xl border border-primary/30 shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-primary/10 text-primary border-0 capitalize">{plan} Plan</Badge>
                </div>
                <UsageStats
                  unlocksUsed={usage.unlocksUsed}
                  unlocksLimit={limits.unlocks}
                  aiCreditsUsed={usage.aiCreditsUsed}
                  aiCreditsLimit={limits.aiCredits}
                  compact
                />
              </div>
              <Button
                variant="outline"
                onClick={() => navigate("/manage-subscription")}
                className="gap-2 rounded-full border-gray-200"
              >
                <Settings className="h-4 w-4" />
                Manage Subscription
              </Button>
            </div>
          </Card>
        )}


        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          {/* Growth Plan */}
          <Card
            className={`p-4 sm:p-8 bg-white rounded-2xl border shadow-sm hover:shadow-lg transition-all relative ${plan === "growth" ? "border-primary ring-2 ring-primary/20" : "border-gray-100"}`}
          >
            {plan === "growth" && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground border-0 text-xs">Your Plan</Badge>
              </div>
            )}
            <div className="text-center mb-4 sm:mb-6">
              <Badge className="mb-3 sm:mb-4 bg-gray-100 text-gray-700 border-0">{PLANS.growth.name}</Badge>
              {billingInterval === "monthly" && (
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Badge className="bg-green-100 text-green-700 border-0 text-xs">{PROMO_CONFIG.discountPercent}% off</Badge>
                </div>
              )}
              <div className="text-3xl sm:text-5xl font-bold text-gray-900 mb-1 sm:mb-2">
                {billingInterval === "monthly" ? (
                  <>
                    <span className="text-xl sm:text-2xl text-gray-400 line-through mr-2">${growthPricing.monthly}</span>
                    ${growthPricing.promoMonthly}<span className="text-lg sm:text-2xl text-gray-500">/month</span>
                  </>
                ) : (
                  <>
                    <span className="text-xl sm:text-2xl text-gray-400 line-through mr-2">${growthPricing.monthly}</span>
                    ${growthPricing.annualMonthly}<span className="text-lg sm:text-2xl text-gray-500">/month</span>
                  </>
                )}
              </div>
              {billingInterval === "monthly" ? (
                <p className="text-xs text-gray-500">for your first month, then ${growthPricing.monthly}/mo</p>
              ) : (
                <>
                  <p className="text-sm text-gray-500">
                    ${growthPricing.annual} billed annually
                  </p>
                  <span className="inline-block mt-2 bg-green-100 text-green-700 text-xs font-semibold px-2 py-1 rounded-full">
                    Save 30% vs monthly
                  </span>
                </>
              )}
              <p className="text-sm sm:text-base text-gray-600 mt-1">{PLANS.growth.tagline}</p>
            </div>

            <div className="space-y-2 sm:space-y-3 mb-6 sm:mb-8">
              {PLANS.growth.features.map((feature, i) => (
                <div key={i} className="flex items-center gap-2 sm:gap-3">
                  <Check className="h-4 w-4 sm:h-5 sm:w-5 text-primary flex-shrink-0" />
                  <span className="text-sm sm:text-base text-gray-700">{feature}</span>
                </div>
              ))}
            </div>

            <Button
              className={`w-full rounded-full ${plan === "growth" ? "bg-gray-100 text-gray-500" : "bg-white border border-gray-200 text-gray-900 hover:bg-gray-50"}`}
              size="lg"
              onClick={() => handleCheckout("growth")}
              disabled={loading === "growth" || plan === "growth"}
            >
              {loading === "growth" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {plan === "growth" ? "Current Plan" : "Choose Growth"}
            </Button>
          </Card>

          {/* Pro Plan */}
          <Card
            className={`p-4 sm:p-8 bg-white rounded-2xl border shadow-sm hover:shadow-lg transition-all relative ${plan === "pro" ? "border-primary ring-2 ring-primary/20" : "border-primary/50"}`}
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <Badge className="bg-primary text-primary-foreground border-0 text-xs">
                {plan === "pro" ? "Your Plan" : "Most Popular"}
              </Badge>
            </div>
            <div className="text-center mb-4 sm:mb-6 pt-2">
              <Badge className="mb-3 sm:mb-4 bg-primary/10 text-primary border-0">{PLANS.pro.name}</Badge>
              {billingInterval === "monthly" && (
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Badge className="bg-green-100 text-green-700 border-0 text-xs">{PROMO_CONFIG.discountPercent}% off</Badge>
                </div>
              )}
              <div className="text-3xl sm:text-5xl font-bold text-gray-900 mb-1 sm:mb-2">
                {billingInterval === "monthly" ? (
                  <>
                    <span className="text-xl sm:text-2xl text-gray-400 line-through mr-2">${proPricing.monthly}</span>
                    ${proPricing.promoMonthly}<span className="text-lg sm:text-2xl text-gray-500">/month</span>
                  </>
                ) : (
                  <>
                    <span className="text-xl sm:text-2xl text-gray-400 line-through mr-2">${proPricing.monthly}</span>
                    ${proPricing.annualMonthly}<span className="text-lg sm:text-2xl text-gray-500">/month</span>
                  </>
                )}
              </div>
              {billingInterval === "monthly" ? (
                <p className="text-xs text-gray-500">for your first month, then ${proPricing.monthly}/mo</p>
              ) : (
                <>
                  <p className="text-sm text-gray-500">
                    ${proPricing.annual} billed annually
                  </p>
                  <span className="inline-block mt-2 bg-green-100 text-green-700 text-xs font-semibold px-2 py-1 rounded-full">
                    Save 30% vs monthly
                  </span>
                </>
              )}
              <p className="text-sm sm:text-base text-gray-600 mt-1">{PLANS.pro.tagline}</p>
            </div>

            <div className="space-y-2 sm:space-y-3 mb-6 sm:mb-8">
              {PLANS.pro.features.map((feature, i) => (
                <div key={i} className="flex items-center gap-2 sm:gap-3">
                  <Check className="h-4 w-4 sm:h-5 sm:w-5 text-primary flex-shrink-0" />
                  <span className="text-sm sm:text-base text-gray-700">{feature}</span>
                </div>
              ))}
            </div>

            <Button
              className={`w-full rounded-full ${plan === "pro" ? "bg-gray-100 text-gray-500" : "bg-gray-900 hover:bg-gray-800 text-white"}`}
              size="lg"
              onClick={() => handleCheckout("pro")}
              disabled={loading === "pro" || plan === "pro"}
            >
              {loading === "pro" ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {plan === "pro" ? "Current Plan" : "Choose Pro"}
            </Button>
          </Card>
        </div>

        {/* Stripe Note */}
        <p className="text-center text-xs text-gray-500">Secure payments powered by Stripe. Cancel anytime.</p>
      </div>
    </DashboardLayout>
  );
};

export default Subscription;
