import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, RefreshCw, PartyPopper, AlertCircle } from "lucide-react";
import { trackPartneroTransaction } from "@/lib/partnero";
import { trackGTMPurchase, trackGTMTrialStart } from "@/lib/gtm";
const BillingSuccess = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  
  const [syncStatus, setSyncStatus] = useState<"checking" | "syncing" | "success" | "timeout" | "unauthenticated">("checking");
  const [isTrial, setIsTrial] = useState(false);
  const [attemptCount, setAttemptCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const conversionTracked = useRef(false);

  const syncSubscription = async () => {
    setSyncStatus("syncing");
    setLastError(null);
    
    // Poll for subscription update
    for (let i = 0; i < 15; i++) {
      setAttemptCount(i + 1);
      
      try {
        console.log(`[BillingSuccess] Attempt ${i + 1}: Checking subscription...`);
        
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setSyncStatus("unauthenticated");
          return;
        }

        // Check subscription directly from database
        const { data: subscription, error } = await supabase
          .from("subscriptions")
          .select("*")
          .eq("user_id", user.id)
          .single();
        
        if (error) {
          console.error(`[BillingSuccess] Attempt ${i + 1} error:`, error);
          setLastError(error.message);
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }
        
        console.log(`[BillingSuccess] Attempt ${i + 1} response:`, subscription);
        
        // Check if subscription is active (trialing or active status)
        if (subscription?.access_status === "active" && 
            (subscription?.status === "trialing" || subscription?.status === "active")) {
          const isTrialSub = subscription.is_trial || subscription.status === "trialing";
          setIsTrial(isTrialSub);
          setSyncStatus("success");
          console.log(`[BillingSuccess] Success! Status: ${subscription.status}, isTrial: ${subscription.is_trial}`);
          
          // Track Partnero conversion (only once)
          if (!conversionTracked.current && subscription.stripe_subscription_id && user.email) {
            conversionTracked.current = true;
            // For trial, use a nominal amount; for paid, this would be the actual amount
            const amount = isTrialSub ? 100 : 2900; // $1 for trial, $29 for growth
            trackPartneroTransaction(
              subscription.stripe_subscription_id,
              amount,
              user.email,
              subscription.plan || 'growth'
            );

            // Fire GTM tracking
            if (isTrialSub) {
              trackGTMTrialStart({
                transactionId: subscription.stripe_subscription_id,
                planName: subscription.plan || 'Growth',
                planId: subscription.plan || 'growth',
                userEmail: user.email,
                userName: user.user_metadata?.full_name
              });
            } else {
              trackGTMPurchase({
                transactionId: subscription.stripe_subscription_id,
                value: 29, // Growth plan price
                currency: 'USD',
                items: [{
                  item_id: subscription.plan || 'growth',
                  item_name: `Pittch ${subscription.plan || 'Growth'}`,
                  item_brand: 'Pittch',
                  item_category: 'Subscription',
                  price: 29,
                  quantity: 1
                }],
                userEmail: user.email,
                userName: user.user_metadata?.full_name
              });
            }
          }
          
          return;
        }
        
        setLastError(`Waiting for webhook... Status: ${subscription?.status || 'none'}`);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(`[BillingSuccess] Attempt ${i + 1} exception:`, err);
        setLastError(errMsg);
      }
      
      await new Promise(r => setTimeout(r, 2000));
    }
    
    // After all attempts, timeout
    setSyncStatus("timeout");
  };

  // Check auth and start syncing on mount
  useEffect(() => {
    const checkAuthAndSync = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        console.log("[BillingSuccess] No authenticated user, redirecting to auth");
        setSyncStatus("unauthenticated");
        setTimeout(() => {
          navigate("/auth", { replace: true });
        }, 2000);
        return;
      }
      
      syncSubscription();
    };
    
    checkAuthAndSync();
  }, []);

  const handleRetry = () => {
    setAttemptCount(0);
    syncSubscription();
  };

  const handleEnterDashboard = () => {
    // Set grace period flag before navigating
    localStorage.setItem('pittch_checkout_grace', Date.now().toString());
    navigate("/brands", { replace: true });
  };

  // Auto-redirect to dashboard after successful sync
  useEffect(() => {
    if (syncStatus === "success") {
      const timer = setTimeout(() => {
        localStorage.setItem('pittch_checkout_grace', Date.now().toString());
        navigate("/brands", { replace: true });
      }, 2500);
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
              {syncStatus === "checking" ? "Verifying your session..." : "Activating your trial..."}
            </p>
            {syncStatus === "syncing" && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Syncing (attempt {attemptCount}/15)</span>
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
              <h1 className="text-2xl font-bold text-foreground">Welcome to Pittch!</h1>
              <PartyPopper className="h-5 w-5 text-primary" />
            </div>
            <p className="text-lg text-muted-foreground mb-4">
              {isTrial ? (
                <>Your <span className="font-semibold text-primary">3-day trial</span> is now active!</>
              ) : (
                <>Your <span className="font-semibold text-primary">Growth</span> plan is active!</>
              )}
            </p>
            
            {isTrial && (
              <div className="bg-primary/5 rounded-xl p-4 mb-6 text-left">
                <p className="text-sm font-medium text-foreground mb-2">Trial limits:</p>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>• 10 email sends/unlocks</li>
                  <li>• 10 AI credits</li>
                </ul>
                <p className="text-xs text-muted-foreground mt-2">
                  Upgrade anytime to unlock full access!
                </p>
              </div>
            )}
            
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-6">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to dashboard...</span>
            </div>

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

export default BillingSuccess;
