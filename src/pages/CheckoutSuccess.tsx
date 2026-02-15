import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, RefreshCw, PartyPopper, AlertCircle } from "lucide-react";
import { trackPartneroTransaction } from "@/lib/partnero";
import { trackGTMPurchase } from "@/lib/gtm";
const CheckoutSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  
  const [syncStatus, setSyncStatus] = useState<"checking" | "syncing" | "success" | "timeout" | "unauthenticated">("checking");
  const [plan, setPlan] = useState<string | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const conversionTracked = useRef(false);

  const PLAN_FEATURES: Record<string, string[]> = {
    growth: [
      "1,000 monthly contacts",
      "500 AI credits",
      "Email templates",
      "Deal tracking"
    ],
    pro: [
      "3,000 monthly contacts",
      "1,500 AI credits",
      "Priority support",
      "Advanced analytics"
    ],
    starter_growth: [
      "3-day free trial included",
      "1,000 monthly contacts",
      "500 AI credits",
      "Email templates",
      "Deal tracking"
    ],
    starter_pro: [
      "3-day free trial included",
      "3,000 monthly contacts",
      "1,500 AI credits",
      "Priority support",
      "Advanced analytics"
    ],
    starter: [
      "3-day free trial included",
      "1,000 monthly contacts",
      "500 AI credits",
      "Email templates",
      "Deal tracking"
    ]
  };

  const syncSubscription = async () => {
    setSyncStatus("syncing");
    setLastError(null);
    
    // Poll for subscription update
    for (let i = 0; i < 8; i++) {
      setAttemptCount(i + 1);
      
      try {
        console.log(`[CheckoutSuccess] Attempt ${i + 1}: Calling check-subscription...`, { sessionId });
        const { data, error } = await supabase.functions.invoke("check-subscription", {
          body: sessionId ? { session_id: sessionId } : undefined
        });
        
        if (error) {
          console.error(`[CheckoutSuccess] Attempt ${i + 1} error:`, error);
          setLastError(error.message);
          await new Promise(r => setTimeout(r, 3000));
          continue;
        }
        
        console.log(`[CheckoutSuccess] Attempt ${i + 1} response:`, data);
        
        if (data?.subscribed && data?.plan && data.plan !== "free") {
          setPlan(data.plan);
          setSyncStatus("success");
          console.log(`[CheckoutSuccess] Success! Plan: ${data.plan}`);
          
          // Track Partnero conversion (only once)
          if (!conversionTracked.current && sessionId) {
            conversionTracked.current = true;
            const { data: { user } } = await supabase.auth.getUser();
            if (user?.email) {
              // Amount in cents based on plan
              const planAmounts: Record<string, number> = {
                pro: 9500,
                growth: 3500,
                starter_pro: 9500,
                starter_growth: 3500,
                starter: 3500,
              };
              const amount = planAmounts[data.plan] || 3500;
              trackPartneroTransaction(sessionId, amount, user.email, data.plan);
            }
          }
          
          return;
        }
        
        // If we got a response but not subscribed, set error info
        if (data && !data.subscribed) {
          setLastError(`Not subscribed yet. Plan: ${data.plan || 'none'}`);
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(`[CheckoutSuccess] Attempt ${i + 1} exception:`, err);
        setLastError(errMsg);
      }
      
      await new Promise(r => setTimeout(r, 3000));
    }
    
    // After all attempts, timeout
    setSyncStatus("timeout");
  };

  const forceSync = async () => {
    console.log("[CheckoutSuccess] Force sync triggered");
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      
      if (error) {
        setLastError(`Force sync error: ${error.message}`);
      } else if (data?.subscribed && data?.plan !== "free") {
        setPlan(data.plan);
        setSyncStatus("success");
      } else {
        setLastError(`Force sync result: subscribed=${data?.subscribed}, plan=${data?.plan}`);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setLastError(`Force sync exception: ${errMsg}`);
    }
  };

  // Check auth and start syncing on mount
  useEffect(() => {
    const checkAuthAndSync = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.log("[CheckoutSuccess] No authenticated user, redirecting to auth");
        setSyncStatus("unauthenticated");
        // Redirect to auth after a brief delay
        setTimeout(() => {
          navigate("/auth", { replace: true });
        }, 2000);
        return;
      }
      
      // User is authenticated, start syncing
      syncSubscription();
    };
    
    checkAuthAndSync();
  }, []);

  const handleRetry = () => {
    setAttemptCount(0);
    syncSubscription();
  };

  const handleEnterDashboard = () => {
    // Set grace period flag and guide flag before navigating
    localStorage.setItem('pittch_checkout_grace', Date.now().toString());
    localStorage.setItem('pittch_show_guide', 'true');
    navigate("/brands", { replace: true });
  };

  // Helper to get friendly plan name
  const getDisplayPlanName = (planId: string): string => {
    const names: Record<string, string> = {
      growth: "Growth",
      pro: "Pro",
      starter_growth: "Starter Growth",
      starter_pro: "Starter Pro",
      starter: "Starter",
    };
    return names[planId] || planId;
  };

  // Fire Meta Pixel and GTM on successful sync
  useEffect(() => {
    if (syncStatus === "success" && plan) {
      // Calculate purchase value
      const storedPlan = localStorage.getItem('pittch_checkout_plan');
      const planValues: Record<string, number> = {
        pro: 95,
        growth: 35,
        starter_pro: 95,
        starter_growth: 35,
        starter: 35,
      };
      let purchaseValue = planValues[plan] || 35;
      let planName = `Pittch ${getDisplayPlanName(plan)}`;
      
      if (storedPlan) {
        try {
          const planData = JSON.parse(storedPlan);
          purchaseValue = planData.value;
          planName = `Pittch ${planData.plan.charAt(0).toUpperCase() + planData.plan.slice(1)} - ${planData.interval}`;
        } catch (e) {
          console.error('[Meta Pixel] Failed to parse stored plan data');
        }
        localStorage.removeItem('pittch_checkout_plan');
      }
      
      // Fire Meta Pixel Purchase event
      if (typeof window !== 'undefined' && typeof (window as any).fbq === 'function') {
        (window as any).fbq('track', 'Purchase', {
          value: purchaseValue,
          currency: 'USD',
          content_name: planName,
          content_type: 'subscription',
        });
        console.log('[Meta Pixel] Purchase event fired:', { value: purchaseValue, currency: 'USD', content_name: planName });
      }

      // Fire GTM Enhanced Ecommerce Purchase event
      const fireGTMPurchase = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        await trackGTMPurchase({
          transactionId: sessionId || `sub_${Date.now()}`,
          value: purchaseValue,
          currency: 'USD',
          items: [{
            item_id: plan,
            item_name: planName,
            item_brand: 'Pittch',
            item_category: 'Subscription',
            price: purchaseValue,
            quantity: 1
          }],
          userEmail: user?.email || undefined,
          userName: user?.user_metadata?.full_name || undefined
        });
      };
      fireGTMPurchase();
    }
  }, [syncStatus, plan, sessionId]);

  // Auto-redirect to dashboard after successful sync
  useEffect(() => {
    if (syncStatus === "success") {
      const timer = setTimeout(() => {
        // Set grace period flag and guide flag before navigating
        localStorage.setItem('pittch_checkout_grace', Date.now().toString());
        localStorage.setItem('pittch_show_guide', 'true');
        navigate("/brands", { replace: true });
      }, 1500); // Quick transition - toast will show on dashboard
      return () => clearTimeout(timer);
    }
  }, [syncStatus, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center bg-card border border-border shadow-lg rounded-2xl">
        {(syncStatus === "checking" || syncStatus === "syncing") && (
          <>
            <div className="relative mx-auto mb-6 w-20 h-20">
              <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
              <div className="relative flex items-center justify-center w-20 h-20 bg-primary/10 rounded-full">
                <Loader2 className="h-10 w-10 text-primary animate-spin" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Payment Successful!</h1>
            <p className="text-muted-foreground mb-4">
              {syncStatus === "checking" ? "Verifying your session..." : "Activating your subscription..."}
            </p>
            {syncStatus === "syncing" && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Syncing (attempt {attemptCount}/8)</span>
              </div>
            )}
          </>
        )}

        {syncStatus === "unauthenticated" && (
          <>
            <div className="relative mx-auto mb-6 w-20 h-20">
              <div className="relative flex items-center justify-center w-20 h-20 bg-muted rounded-full">
                <Loader2 className="h-10 w-10 text-muted-foreground animate-spin" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Session Expired</h1>
            <p className="text-muted-foreground mb-4">
              Redirecting you to sign in...
            </p>
          </>
        )}

        {syncStatus === "success" && (
          <>
            <div className="mx-auto mb-6 w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="h-12 w-12 text-green-600" />
            </div>
            <div className="flex items-center justify-center gap-2 mb-2">
              <PartyPopper className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">You're All Set!</h1>
              <PartyPopper className="h-5 w-5 text-primary" />
            </div>
            <p className="text-lg text-muted-foreground mb-4">
              Welcome to the <span className="font-semibold text-primary">{getDisplayPlanName(plan)}</span> plan!
            </p>
            
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-6">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to dashboard...</span>
            </div>
            
            {plan && PLAN_FEATURES[plan] && (
              <div className="bg-muted/50 rounded-xl p-4 mb-6 text-left">
                <p className="text-sm font-medium text-foreground mb-3">Your plan includes:</p>
                <ul className="space-y-2">
                  {PLAN_FEATURES[plan].map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button 
              onClick={handleEnterDashboard}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-full"
              size="lg"
            >
              Enter Dashboard Now
            </Button>
          </>
        )}

        {syncStatus === "timeout" && (
          <>
            <div className="mx-auto mb-6 w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center">
              <RefreshCw className="h-10 w-10 text-yellow-600" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Taking Longer Than Expected</h1>
            <p className="text-muted-foreground mb-4">
              Your payment was successful! The subscription is being processed.
            </p>
            
            {lastError && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 mb-4 text-left">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-destructive">{lastError}</p>
                </div>
              </div>
            )}
            
            <div className="space-y-3">
              <Button 
                onClick={handleRetry}
                variant="outline"
                className="w-full rounded-full"
                size="lg"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Try Again
              </Button>
              <Button 
                onClick={forceSync}
                variant="outline"
                className="w-full rounded-full"
              >
                Force Sync Now
              </Button>
              <Button 
                onClick={handleEnterDashboard}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-full"
                size="lg"
              >
                Continue to Dashboard
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default CheckoutSuccess;