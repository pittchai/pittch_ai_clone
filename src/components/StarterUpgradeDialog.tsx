import { useState } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, Check, Loader2 } from "lucide-react";
import { PLANS } from "@/config/pricing";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type LimitType = 'unlocks' | 'emails' | 'ai_credits' | 'campaigns';

interface StarterUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  limitType: LimitType;
  limitReached: number;
}

const LIMIT_MESSAGES: Record<LimitType, (limit: number) => string> = {
  unlocks: () => `Unlock verified influencer and partnerships manager emails & brands actively working with creators`,
  emails: (limit) => `You've sent all ${limit} emails available on your plan`,
  ai_credits: (limit) => `You've used all ${limit} AI credits available on your plan`,
  campaigns: (limit) => `You've created all ${limit} campaigns available on your plan`,
};

const StarterUpgradeDialog = ({
  open,
  onOpenChange,
  limitType,
  limitReached,
}: StarterUpgradeDialogProps) => {
  const [loadingPlan, setLoadingPlan] = useState<'growth' | 'pro' | null>(null);

  const handleUpgrade = async (plan: 'growth' | 'pro') => {
    setLoadingPlan(plan);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please log in to upgrade");
        return;
      }

      // Use create-checkout which handles users without a Stripe customer
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { plan, interval: 'monthly' },
      });

      if (error) throw error;

      if (data?.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      } else if (data?.error === 'already_subscribed') {
        toast.info("You already have an active subscription");
        onOpenChange(false);
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error('Checkout error:', err);
      toast.error(err instanceof Error ? err.message : "Failed to start checkout. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-[600px] p-0">
        <div className="flex-1 overflow-y-auto">
          <ResponsiveDialogHeader className="p-6 pb-4 text-center">
            <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <Lock className="h-6 w-6 text-destructive" />
            </div>
            <ResponsiveDialogTitle className="text-xl font-bold">
              Upgrade to Continue
            </ResponsiveDialogTitle>
            <p className="text-muted-foreground text-sm mt-2">
              {LIMIT_MESSAGES[limitType](limitReached)}
            </p>
          </ResponsiveDialogHeader>

          <div className="px-6 pb-6">
            {/* Discount Banner */}
            <div className="bg-[#FC4C03]/10 rounded-lg p-3 mb-4 text-center">
              <span className="text-sm">
                🎉 <span className="font-semibold text-[#FC4C03]">20% off</span>{" "}
                your first month with code{" "}
                <span className="font-mono font-bold text-[#FC4C03]">BRANDDEALS</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Growth Plan */}
              <div className="border rounded-xl p-5 bg-card hover:border-primary/50 transition-colors relative">
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="font-semibold text-lg">{PLANS.growth.name}</h3>
                    <Badge variant="outline" className="text-[#FC4C03] border-[#FC4C03] text-xs mt-1">
                      20% off
                    </Badge>
                  </div>

                  <div className="text-center">
                    <div className="flex items-baseline justify-center gap-2">
                      <span className="text-muted-foreground line-through text-sm">${PLANS.growth.pricing.monthly}</span>
                      <span className="text-2xl font-bold">${Math.round(PLANS.growth.pricing.monthly * 0.8)}</span>
                      <span className="text-muted-foreground text-sm">/month</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">for your first month, then ${PLANS.growth.pricing.monthly}/mo</p>
                  </div>

                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.growth.limits.contacts.toLocaleString()} contacts/mo</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.growth.limits.emails.toLocaleString()} emails/mo</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.growth.limits.aiCredits} AI credits</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>2 campaigns</span>
                    </li>
                  </ul>

                  <Button 
                    className="w-full" 
                    variant="outline"
                    onClick={() => handleUpgrade('growth')}
                    disabled={loadingPlan !== null}
                  >
                    {loadingPlan === 'growth' ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      'Choose Growth'
                    )}
                  </Button>
                </div>
              </div>

              {/* Pro Plan */}
              <div className="border-2 border-primary rounded-xl p-5 bg-card relative">
                <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground">
                  MOST POPULAR
                </Badge>
                
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="font-semibold text-lg">{PLANS.pro.name}</h3>
                    <Badge variant="outline" className="text-[#FC4C03] border-[#FC4C03] text-xs mt-1">
                      20% off
                    </Badge>
                  </div>

                  <div className="text-center">
                    <div className="flex items-baseline justify-center gap-2">
                      <span className="text-muted-foreground line-through text-sm">${PLANS.pro.pricing.monthly}</span>
                      <span className="text-2xl font-bold">${Math.round(PLANS.pro.pricing.monthly * 0.8)}</span>
                      <span className="text-muted-foreground text-sm">/month</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">for your first month, then ${PLANS.pro.pricing.monthly}/mo</p>
                  </div>

                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.pro.limits.contacts.toLocaleString()} contacts/mo</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.pro.limits.emails.toLocaleString()} emails/mo</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>{PLANS.pro.limits.aiCredits.toLocaleString()} AI credits</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>Unlimited campaigns</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>Multi-step sequences</span>
                    </li>
                  </ul>

                  <Button 
                    className="w-full"
                    onClick={() => handleUpgrade('pro')}
                    disabled={loadingPlan !== null}
                  >
                    {loadingPlan === 'pro' ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      'Choose Pro'
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};

export default StarterUpgradeDialog;