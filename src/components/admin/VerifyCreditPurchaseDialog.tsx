import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle, Loader2, Zap, Search, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface VerifyResult {
  success: boolean;
  already_applied?: boolean;
  credits_amount?: number;
  new_limit?: number;
  error?: string;
}

interface VerifyCreditPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerifyComplete?: () => void;
}

export function VerifyCreditPurchaseDialog({ open, onOpenChange, onVerifyComplete }: VerifyCreditPurchaseDialogProps) {
  const [sessionId, setSessionId] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyComplete, setVerifyComplete] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    if (!sessionId.trim()) {
      toast.error("Please enter a Stripe session ID");
      return;
    }

    // Validate session ID format
    if (!sessionId.startsWith("cs_")) {
      toast.error("Invalid session ID format. Session IDs start with 'cs_'");
      return;
    }

    setVerifying(true);
    setError(null);

    try {
      const { data, error: invokeError } = await supabase.functions.invoke("verify-credit-purchase", {
        body: { session_id: sessionId.trim() }
      });

      if (invokeError) {
        throw new Error(invokeError.message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      setResult(data);
      setVerifyComplete(true);

      if (data.success) {
        if (data.already_applied) {
          toast.info(`Credits were already applied for this session (${data.credits_amount} credits)`);
        } else {
          toast.success(`Successfully applied ${data.credits_amount} AI credits!`);
        }
        onVerifyComplete?.();
      }
    } catch (err) {
      console.error("Verification failed:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to verify credit purchase";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setVerifying(false);
    }
  };

  const handleClose = () => {
    setVerifyComplete(false);
    setResult(null);
    setError(null);
    setSessionId("");
    onOpenChange(false);
  };

  const handleReset = () => {
    setVerifyComplete(false);
    setResult(null);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Verify Credit Purchase
          </DialogTitle>
          <DialogDescription>
            Enter a Stripe checkout session ID to verify and apply missing AI credits.
          </DialogDescription>
        </DialogHeader>

        {verifyComplete && result?.success ? (
          <div className="space-y-4 py-4">
            <div className="flex flex-col items-center justify-center py-4 text-center">
              <CheckCircle className="h-12 w-12 text-green-500 mb-3" />
              <h3 className="text-lg font-semibold mb-1">
                {result.already_applied ? "Already Applied" : "Credits Applied!"}
              </h3>
              {result.already_applied && (
                <p className="text-sm text-muted-foreground">
                  These credits were already added to the user's account.
                </p>
              )}
            </div>

            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Credits Amount</span>
                <Badge className="bg-green-500">
                  <Zap className="h-3 w-3 mr-1" />
                  {result.credits_amount}
                </Badge>
              </div>
              {result.new_limit !== undefined && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">New Credit Limit</span>
                  <span className="font-medium">{result.new_limit}</span>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Session ID</span>
                <span className="text-xs font-mono truncate max-w-[150px]">{sessionId}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={handleReset} className="flex-1">
                Verify Another
              </Button>
              <Button onClick={handleClose} className="flex-1">
                Close
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="session-id">Stripe Checkout Session ID</Label>
              <Input
                id="session-id"
                placeholder="cs_live_xxxxx or cs_test_xxxxx"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                disabled={verifying}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Find session IDs in Stripe Dashboard → Payments → Checkout sessions
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-destructive p-3 bg-destructive/10 text-destructive text-sm flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="rounded-lg border p-3 bg-muted/50">
              <h4 className="font-medium text-sm mb-2">What this does:</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Verifies the payment was successful in Stripe</li>
                <li>• Checks if credits were already applied (prevents duplicates)</li>
                <li>• Adds credits to the user's ai_credits_limit</li>
                <li>• Records the transaction in billing_events</li>
              </ul>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={handleClose} className="flex-1" disabled={verifying}>
                Cancel
              </Button>
              <Button 
                onClick={handleVerify} 
                className="flex-1" 
                disabled={verifying || !sessionId.trim()}
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4 mr-2" />
                    Verify & Apply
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
