import { ReactNode, useEffect, useState, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSubscription } from "@/hooks/useSubscription";
import { usePostUpgradeAction } from "@/hooks/usePostUpgradeAction";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast as sonnerToast } from "sonner";
import { Confetti } from "@/components/onboarding/Confetti";
import { supabase } from "@/integrations/supabase/client";

interface SubscriptionGuardProps {
  children: ReactNode;
}

// Grace period key for localStorage
const CHECKOUT_GRACE_KEY = 'pittch_checkout_grace';
const GRACE_PERIOD_MS = 30000; // 30 seconds grace period after checkout

// Synchronously check if we're in grace period on initial load
const getInitialGracePeriod = (): boolean => {
  const graceTimestamp = localStorage.getItem(CHECKOUT_GRACE_KEY);
  if (graceTimestamp) {
    const graceTime = parseInt(graceTimestamp, 10);
    return Date.now() - graceTime < GRACE_PERIOD_MS;
  }
  return false;
};

const SubscriptionGuard = ({ children }: SubscriptionGuardProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    loading, 
    accessStatus, 
    hasActiveAccess, 
    refetch, 
    initialSyncComplete,
    isTrial,
    plan,
    isPortfolioOnly
  } = useSubscription();
  
  // Handle post-upgrade blocked action retry
  usePostUpgradeAction();
  
  // Initialize synchronously to prevent flash redirect
  const [isInGracePeriod, setIsInGracePeriod] = useState(getInitialGracePeriod);
  const [showConfetti, setShowConfetti] = useState(false);
  const [syncAttempts, setSyncAttempts] = useState(0);
  const redirectAttempts = useRef(0);

  // Direct synchronous check for grace period - prevents race conditions
  const isInGracePeriodDirect = (): boolean => {
    const graceTimestamp = localStorage.getItem(CHECKOUT_GRACE_KEY);
    return graceTimestamp ? Date.now() - parseInt(graceTimestamp, 10) < GRACE_PERIOD_MS : false;
  };

  // Check if we're in a grace period after checkout
  useEffect(() => {
    const graceTimestamp = localStorage.getItem(CHECKOUT_GRACE_KEY);
    if (graceTimestamp) {
      const graceTime = parseInt(graceTimestamp, 10);
      const now = Date.now();
      if (now - graceTime < GRACE_PERIOD_MS) {
        setIsInGracePeriod(true);
        setSyncAttempts(0);
        console.log('[SubscriptionGuard] In grace period, waiting for webhook...');
        
        // Poll for subscription updates during grace period
        const pollInterval = setInterval(async () => {
          setSyncAttempts(prev => prev + 1);
          console.log('[SubscriptionGuard] Polling for subscription update...');
          await refetch();
        }, 2000);
        
        // Clear grace period after timeout
        const timeout = setTimeout(() => {
          console.log('[SubscriptionGuard] Grace period ended');
          localStorage.removeItem(CHECKOUT_GRACE_KEY);
          setIsInGracePeriod(false);
        }, GRACE_PERIOD_MS - (now - graceTime));
        
        return () => {
          clearInterval(pollInterval);
          clearTimeout(timeout);
        };
      } else {
        // Grace period expired, clean up
        localStorage.removeItem(CHECKOUT_GRACE_KEY);
      }
    }
  }, [refetch]);

  // Track if we've shown the activation toast
  const hasShownToast = useRef(false);

  // If user gains access during grace period, clear it and show toast + confetti
  useEffect(() => {
    if (hasActiveAccess && isInGracePeriod && !hasShownToast.current) {
      console.log('[SubscriptionGuard] Access granted, clearing grace period');
      localStorage.removeItem(CHECKOUT_GRACE_KEY);
      setIsInGracePeriod(false);
      hasShownToast.current = true;
      
      // Show confetti for paid upgrades
      if (!isTrial) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 4000);
      }
      
      // Show celebratory toast with plan name
      const planName = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : '';
      sonnerToast.success(
        `Welcome to Pittch${planName ? ` ${planName}` : ''}! 🎉`,
        {
          description: "Your subscription is now active. Time to land some deals!",
          duration: 5000,
        }
      );
    }
  }, [hasActiveAccess, isInGracePeriod, plan]);

  useEffect(() => {
    // Check grace period synchronously on each render to prevent race conditions
    const graceTimestamp = localStorage.getItem(CHECKOUT_GRACE_KEY);
    const inGrace = graceTimestamp ? Date.now() - parseInt(graceTimestamp, 10) < GRACE_PERIOD_MS : false;
    
    // Don't redirect if we're still loading or initial sync isn't complete
    if (loading || !initialSyncComplete) return;
    
    // Don't redirect if we're in a grace period (just came from checkout)
    if (inGrace || isInGracePeriod) {
      console.log('[SubscriptionGuard] Skipping redirect - in grace period (direct check)');
      return;
    }

    // Handle portfolio-only users - restrict to portfolio routes
    if (isPortfolioOnly) {
      const currentPath = location.pathname;
      const allowedPaths = ['/portfolio', '/subscribe', '/settings', '/auth'];
      const isAllowed = allowedPaths.some(p => currentPath.startsWith(p));
      
      if (!isAllowed) {
        console.log('[SubscriptionGuard] Portfolio-only user, redirecting to portfolio editor');
        navigate("/portfolio/edit", { replace: true });
      }
      return;
    }
    
      if (!hasActiveAccess) {
      // Non-active user detected - redirect to subscribe (keep session for checkout)
      if (accessStatus === "pending_subscription" || accessStatus === "canceled" || accessStatus === "payment_failed") {
        redirectAttempts.current += 1;
        console.log(`[SubscriptionGuard] Non-active user detected, redirect attempt ${redirectAttempts.current}`);
        
        if (redirectAttempts.current > 2) {
          // Safety valve: break out of stale React state with hard navigation
          console.log('[SubscriptionGuard] Too many redirect attempts, forcing hard navigation');
          window.location.href = "/subscribe";
          return;
        }
        
        navigate("/subscribe", { replace: true });
      }
    }
  }, [loading, initialSyncComplete, hasActiveAccess, accessStatus, navigate, isInGracePeriod, isPortfolioOnly, location.pathname]);

  // Check grace period directly to prevent any flash
  const inGraceNow = isInGracePeriodDirect();
  
  if (loading || !initialSyncComplete || isInGracePeriod || inGraceNow) {
    const isActivating = isInGracePeriod || inGraceNow;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">
            {isActivating ? "Activating your subscription..." : "Checking subscription status..."}
          </p>
          {isActivating && syncAttempts > 0 && (
            <p className="text-xs text-muted-foreground/70">
              Checking status... (attempt {syncAttempts})
            </p>
          )}
        </div>
      </div>
    );
  }


  // No active access - will be redirected by useEffect
  // But NOT if we're in grace period (double-check to prevent flash)
  if (!hasActiveAccess && !isInGracePeriodDirect()) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {showConfetti && <Confetti />}
      {children}
    </>
  );
};

export default SubscriptionGuard;
