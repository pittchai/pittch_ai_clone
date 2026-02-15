import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  Settings, 
  Loader2, 
  ArrowLeft, 
  Zap, 
  Check,
  ExternalLink
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { toast } from "sonner";
import UsageStats from "@/components/UsageStats";

const ManageSubscription = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'annual'>('monthly');
  const [verifyingCredits, setVerifyingCredits] = useState(false);
  const { plan, isPaid, limits, usage, refetch } = useSubscription();

  // Handle credit purchase success - verify and apply credits
  useEffect(() => {
    const creditsSuccess = searchParams.get('credits_success');
    const sessionId = searchParams.get('session_id');
    const amount = searchParams.get('amount');

    if (creditsSuccess === 'true' && sessionId) {
      const verifyCredits = async () => {
        setVerifyingCredits(true);
        try {
          console.log('[ManageSubscription] Verifying credit purchase', { sessionId, amount });
          
          const { data, error } = await supabase.functions.invoke('verify-credit-purchase', {
            body: { session_id: sessionId }
          });

          if (error) throw error;

          if (data?.success) {
            if (data.already_applied) {
              toast.success(`${amount || data.credits_amount} AI credits were already added to your account!`);
            } else {
              toast.success(`Successfully added ${data.credits_amount} AI credits to your account!`);
            }
            // Refresh subscription data to show updated credits
            refetch();
          } else {
            console.error('[ManageSubscription] Credit verification failed', data);
            toast.error(data?.error || 'Failed to verify credit purchase');
          }
        } catch (error: any) {
          console.error('[ManageSubscription] Error verifying credits:', error);
          toast.error('Failed to verify credit purchase. Please contact support if credits are missing.');
        } finally {
          setVerifyingCredits(false);
          // Clear URL params
          setSearchParams({});
        }
      };

      verifyCredits();
    } else if (creditsSuccess === 'true' && amount && !sessionId) {
      // Legacy flow - show success but note credits may take time
      toast.success(`Purchase complete! ${amount} AI credits will be added shortly.`);
      setSearchParams({});
      // Refresh after a delay for webhook to process
      setTimeout(() => refetch(), 2000);
    }
  }, [searchParams, setSearchParams, refetch]);

  const handleCheckout = async (selectedPlan: 'growth' | 'pro') => {
    setLoading(selectedPlan);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { plan: selectedPlan, interval: billingInterval }
      });

      if (error) throw error;

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error('Error creating checkout:', error);
      toast.error(error.message || 'Failed to start checkout');
    } finally {
      setLoading(null);
    }
  };

  const handleUpgrade = async (targetPlan: 'pro') => {
    setLoading(targetPlan);
    try {
      const { data, error } = await supabase.functions.invoke('upgrade-subscription', {
        body: { targetPlan, interval: billingInterval }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Subscription upgraded to Pro! A prorated credit will be applied to your account.');
        refetch();
      } else if (data?.error) {
        // Handle payment-related errors with option to update payment method
        if (data.requiresPaymentUpdate) {
          toast.error(data.error, {
            action: {
              label: 'Update Payment',
              onClick: () => handleManageSubscription()
            },
            duration: 8000
          });
        } else {
          toast.error(data.error);
        }
      }
    } catch (error: any) {
      console.error('Error upgrading subscription:', error);
      toast.error(error.message || 'Failed to upgrade subscription');
    } finally {
      setLoading(null);
    }
  };

  const handleManageSubscription = async () => {
    setLoading('manage');
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal');

      if (error) throw error;

      if (data?.error === 'no_customer') {
        toast.info('Choose a plan to get started');
        navigate('/subscription');
        return;
      }

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error('Error opening portal:', error);
      toast.error(error.message || 'Failed to open subscription management');
    } finally {
      setLoading(null);
    }
  };

  const handleBuyCredits = async (creditAmount: number) => {
    setLoading(`credits-${creditAmount}`);
    try {
      const { data, error } = await supabase.functions.invoke('purchase-credits', {
        body: { credits: creditAmount }
      });

      if (error) throw error;

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error('Error purchasing credits:', error);
      toast.error(error.message || 'Failed to start credit purchase');
    } finally {
      setLoading(null);
    }
  };

  const creditPacks = [
    { amount: 100, price: 3 },
    { amount: 200, price: 5 },
    { amount: 500, price: 10 },
  ];

  const pricing = {
    growth: {
      monthly: 35,
      annual: 294,
      annualMonthly: 24.50,
    },
    pro: {
      monthly: 95,
      annual: 798,
      annualMonthly: 66.50,
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate('/settings')}
            className="rounded-full"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Manage Subscription</h1>
            <p className="text-sm sm:text-base text-gray-600">View your plan, usage, and billing</p>
          </div>
        </div>

        {/* Current Plan Overview */}
        <Card className="p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10">
                <CreditCard className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold text-gray-900">Current Plan</h2>
                  <Badge className={`capitalize ${isPaid ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-600'} border-0`}>
                    {plan}
                  </Badge>
                </div>
                <p className="text-gray-600 text-sm mt-1">
                  {isPaid ? 'Your subscription renews monthly' : 'Upgrade to unlock more features'}
                </p>
              </div>
            </div>
          </div>

          {/* Full Usage Stats */}
          <UsageStats
            unlocksUsed={usage.unlocksUsed}
            unlocksLimit={limits.unlocks}
            aiCreditsUsed={usage.aiCreditsUsed}
            aiCreditsLimit={limits.aiCredits}
          />
        </Card>

        {/* Buy AI Credits */}
        <Card className="p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Zap className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Buy AI Credits</h2>
              <p className="text-sm text-gray-600">Purchase additional AI credits for lead finding and content generation</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {creditPacks.map((pack) => (
              <Card 
                key={pack.amount}
                className="p-4 border border-gray-200 hover:border-primary/50 transition-all cursor-pointer"
              >
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{pack.amount}</div>
                  <div className="text-sm text-gray-500 mb-3">AI Credits</div>
                  <div className="text-lg font-semibold text-primary mb-3">${pack.price}</div>
                  <Button
                    size="sm"
                    className="w-full bg-primary hover:bg-primary/90 text-white rounded-full"
                    onClick={() => handleBuyCredits(pack.amount)}
                    disabled={loading === `credits-${pack.amount}`}
                  >
                    {loading === `credits-${pack.amount}` ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Buy Now'
                    )}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </Card>

        {/* Upgrade Options (if not on highest plan) */}
        {plan !== 'pro' && (
          <Card className="p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Upgrade Your Plan</h2>
                <p className="text-sm text-gray-600">Get more contacts, emails, and AI credits</p>
              </div>
              {/* Billing Toggle */}
              <div className="bg-gray-100 p-1 rounded-full inline-flex items-center gap-1">
                <button
                  onClick={() => setBillingInterval('monthly')}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                    billingInterval === 'monthly'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingInterval('annual')}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all flex items-center gap-1 ${
                    billingInterval === 'annual'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Annual
                  <Badge className="bg-primary text-primary-foreground border-0 text-[10px]">-30%</Badge>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Growth Plan */}
              {plan !== 'growth' && (
                <Card className="p-5 border border-gray-200 hover:border-primary/50 transition-all">
                  <div className="flex items-center justify-between mb-3">
                    <Badge className="bg-gray-100 text-gray-700 border-0">Growth</Badge>
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {billingInterval === 'monthly' ? `$${pricing.growth.monthly}` : `$${pricing.growth.annualMonthly}`}
                    <span className="text-sm font-normal text-gray-500">/month</span>
                  </div>
                  {billingInterval === 'annual' && (
                    <p className="text-xs text-gray-500 mb-3">${pricing.growth.annual} billed annually</p>
                  )}
                <ul className="space-y-2 mb-4 text-sm">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary" />
                      <span>1,000 brand contacts/month</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary" />
                      <span>1,000 emails/month</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary" />
                      <span>500 AI credits/month</span>
                    </li>
                  </ul>
                  <Button
                    className="w-full rounded-full"
                    variant="outline"
                    onClick={() => handleCheckout('growth')}
                    disabled={loading === 'growth'}
                  >
                    {loading === 'growth' ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : null}
                    Upgrade to Growth
                  </Button>
                </Card>
              )}

              {/* Pro Plan */}
              <Card className={`p-5 border ${plan === 'growth' ? 'border-primary/50 bg-primary/5' : 'border-gray-200'} hover:border-primary/50 transition-all`}>
                <div className="flex items-center justify-between mb-3">
                  <Badge className="bg-primary/10 text-primary border-0">Pro</Badge>
                  <Badge className="bg-primary text-white border-0 text-xs">Recommended</Badge>
                </div>
                <div className="text-2xl font-bold text-gray-900 mb-1">
                  {billingInterval === 'monthly' ? `$${pricing.pro.monthly}` : `$${pricing.pro.annualMonthly}`}
                  <span className="text-sm font-normal text-gray-500">/month</span>
                </div>
                {billingInterval === 'annual' && (
                  <p className="text-xs text-gray-500 mb-3">${pricing.pro.annual} billed annually</p>
                )}
                <ul className="space-y-2 mb-4 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    <span>3,000 brand contacts/month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    <span>3,000 emails/month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    <span>1,500 AI credits/month</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    <span>Multi-step email sequences</span>
                  </li>
                </ul>
                {plan === 'growth' && (
                  <p className="text-xs text-green-600 mb-3">
                    Upgrade is immediate. You'll receive a prorated credit for your unused Growth time.
                  </p>
                )}
                <Button
                  className="w-full rounded-full bg-gray-900 hover:bg-gray-800 text-white"
                  onClick={() => plan === 'growth' ? handleUpgrade('pro') : handleCheckout('pro')}
                  disabled={loading === 'pro'}
                >
                  {loading === 'pro' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  {plan === 'growth' ? 'Upgrade to Pro' : 'Get Pro'}
                </Button>
              </Card>
            </div>
          </Card>
        )}

        {/* Billing & Subscription Management */}
        <Card className="p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Settings className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Billing & Management</h2>
              <p className="text-sm text-gray-600">Manage your subscription through Stripe</p>
            </div>
          </div>

          <div className="space-y-4">
            {isPaid ? (
              <>
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                  <div>
                    <p className="font-medium text-gray-900">Manage Billing</p>
                    <p className="text-sm text-gray-500">Update payment method, view invoices, change plan</p>
                  </div>
                <Button
                    variant="outline"
                    className="gap-2 rounded-full"
                    onClick={handleManageSubscription}
                    disabled={loading === 'manage'}
                  >
                    {loading === 'manage' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ExternalLink className="h-4 w-4" />
                    )}
                    Open Portal
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div>
                  <p className="font-medium text-gray-900">No active subscription</p>
                  <p className="text-sm text-gray-500">Upgrade to a paid plan to access premium features</p>
                </div>
                <Button
                  className="gap-2 rounded-full bg-primary hover:bg-primary/90"
                  onClick={() => navigate('/subscription')}
                >
                  View Plans
                </Button>
              </div>
            )}
          </div>

          <p className="text-center text-xs text-gray-500 mt-6">
            Secure payments powered by Stripe. Cancel anytime.
          </p>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ManageSubscription;
