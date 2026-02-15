import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, RefreshCw, CheckCircle, Loader2, CreditCard, Zap, Mail, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AppUser {
  id: string;
  email: string;
  full_name: string | null;
  plan: string;
  status: string;
  access_status: string;
  is_trial: boolean;
  ai_credits_used: number;
  ai_credits_limit: number;
  emails_used: number;
  emails_limit: number;
  contacts_used: number;
  contacts_limit: number;
  unlocks_used: number;
  unlocks_limit: number;
  stripe_customer_id: string | null;
}

interface SyncResult {
  subscribed: boolean;
  plan: string;
  subscription_end: string | null;
  is_trial: boolean;
  trial_ends_at: string | null;
  wasFixed?: boolean;
  previousState?: {
    is_trial: boolean;
    limits: {
      unlocks: number;
      emails: number;
      ai_credits: number;
    };
  };
  newState?: {
    is_trial: boolean;
    limits: {
      unlocks: number;
      emails: number;
      ai_credits: number;
    };
  };
}

interface SyncSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AppUser | null;
  onSyncComplete: () => void;
}

export function SyncSubscriptionDialog({ open, onOpenChange, user, onSyncComplete }: SyncSubscriptionDialogProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncComplete, setSyncComplete] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSync = async () => {
    if (!user) return;

    setSyncing(true);
    setError(null);

    try {
      // Get current subscription state before sync
      const { data: beforeSync } = await supabase
        .from('subscriptions')
        .select('is_trial, unlocks_limit, emails_limit, ai_credits_limit')
        .eq('user_id', user.id)
        .single();

      // Call check-subscription to sync with Stripe
      const { data: { session } } = await supabase.auth.getSession();
      
      // We need to call the function as if we're the user to trigger the sync
      // But since we're admin, we'll use a direct database approach
      const response = await supabase.functions.invoke("admin-sync-subscription", {
        body: { userId: user.id },
        headers: { Authorization: `Bearer ${session?.access_token}` }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      // Get the updated state
      const { data: afterSync } = await supabase
        .from('subscriptions')
        .select('plan, is_trial, status, access_status, unlocks_limit, emails_limit, ai_credits_limit, billing_period_end, trial_ends_at')
        .eq('user_id', user.id)
        .single();

      const wasFixed = beforeSync?.is_trial === true && afterSync?.is_trial === false;

      setResult({
        subscribed: afterSync?.access_status === 'active',
        plan: afterSync?.plan || 'free',
        subscription_end: afterSync?.billing_period_end,
        is_trial: afterSync?.is_trial || false,
        trial_ends_at: afterSync?.trial_ends_at,
        wasFixed,
        previousState: beforeSync ? {
          is_trial: beforeSync.is_trial,
          limits: {
            unlocks: beforeSync.unlocks_limit,
            emails: beforeSync.emails_limit,
            ai_credits: beforeSync.ai_credits_limit,
          }
        } : undefined,
        newState: afterSync ? {
          is_trial: afterSync.is_trial,
          limits: {
            unlocks: afterSync.unlocks_limit,
            emails: afterSync.emails_limit,
            ai_credits: afterSync.ai_credits_limit,
          }
        } : undefined,
      });

      setSyncComplete(true);
      
      if (wasFixed) {
        toast.success(`Fixed subscription for ${user.email} - limits updated!`);
      } else {
        toast.success(`Subscription synced for ${user.email}`);
      }
      
      onSyncComplete();
    } catch (err) {
      console.error("Sync failed:", err);
      setError(err instanceof Error ? err.message : "Failed to sync subscription");
      toast.error("Failed to sync subscription");
    } finally {
      setSyncing(false);
    }
  };

  const handleClose = () => {
    setSyncComplete(false);
    setResult(null);
    setError(null);
    onOpenChange(false);
  };

  const getPlanBadgeVariant = (plan: string) => {
    switch (plan) {
      case "growth": return "default";
      case "pro": return "secondary";
      default: return "outline";
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Sync Subscription with Stripe
          </DialogTitle>
          <DialogDescription>
            This will check Stripe for the user's actual subscription status and update the database accordingly.
          </DialogDescription>
        </DialogHeader>

        {syncComplete && result ? (
          <div className="space-y-4 py-4">
            <div className="flex flex-col items-center justify-center py-4 text-center">
              <CheckCircle className="h-12 w-12 text-green-500 mb-3" />
              <h3 className="text-lg font-semibold mb-1">Sync Complete</h3>
              {result.wasFixed && (
                <Badge variant="default" className="bg-green-500 mb-2">
                  Mismatch Fixed!
                </Badge>
              )}
            </div>

            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Plan</span>
                <Badge variant={getPlanBadgeVariant(result.plan)}>
                  {result.plan.toUpperCase()}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={result.subscribed ? "default" : "secondary"}>
                  {result.subscribed ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Trial</span>
                <span>{result.is_trial ? "Yes" : "No"}</span>
              </div>
              {result.subscription_end && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Period End</span>
                  <span className="text-sm">{new Date(result.subscription_end).toLocaleDateString()}</span>
                </div>
              )}
            </div>

            {result.wasFixed && result.previousState && result.newState && (
              <div className="rounded-lg border border-green-500/50 p-4 bg-green-500/5">
                <h4 className="font-medium text-green-700 mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Limits Corrected
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground mb-1">Before</p>
                    <div className="space-y-1">
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>Unlocks: {result.previousState.limits.unlocks}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        <span>Emails: {result.previousState.limits.emails}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Zap className="h-3 w-3" />
                        <span>AI: {result.previousState.limits.ai_credits}</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">After</p>
                    <div className="space-y-1 text-green-700">
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>Unlocks: {result.newState.limits.unlocks}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        <span>Emails: {result.newState.limits.emails}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Zap className="h-3 w-3" />
                        <span>AI: {result.newState.limits.ai_credits}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <Button onClick={handleClose} className="w-full">
              Close
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            {/* User Info */}
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{user.full_name || user.email}</span>
                <Badge variant={getPlanBadgeVariant(user.plan)}>
                  {user.plan.toUpperCase()}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div className="text-center p-2 rounded bg-background">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <Users className="h-3 w-3" />
                    <span>Unlocks</span>
                  </div>
                  <span className="font-medium">{user.unlocks_used}/{user.unlocks_limit}</span>
                </div>
                <div className="text-center p-2 rounded bg-background">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <Mail className="h-3 w-3" />
                    <span>Emails</span>
                  </div>
                  <span className="font-medium">{user.emails_used}/{user.emails_limit}</span>
                </div>
                <div className="text-center p-2 rounded bg-background">
                  <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                    <Zap className="h-3 w-3" />
                    <span>AI</span>
                  </div>
                  <span className="font-medium">{user.ai_credits_used}/{user.ai_credits_limit}</span>
                </div>
              </div>

              {user.is_trial && (
                <div className="mt-3 p-2 rounded bg-yellow-500/10 border border-yellow-500/30">
                  <div className="flex items-center gap-2 text-yellow-700 text-sm">
                    <AlertTriangle className="h-4 w-4" />
                    <span>User is on trial - sync will check if they have an active paid subscription</span>
                  </div>
                </div>
              )}

              {user.stripe_customer_id && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Stripe Customer: {user.stripe_customer_id}
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-lg border border-destructive p-3 bg-destructive/10 text-destructive text-sm">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <Button variant="outline" onClick={handleClose} className="flex-1" disabled={syncing}>
                Cancel
              </Button>
              <Button onClick={handleSync} className="flex-1" disabled={syncing}>
                {syncing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync with Stripe
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
