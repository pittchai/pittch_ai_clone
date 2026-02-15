import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, RefreshCw, User, Mail, CreditCard, Calendar, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AppUser {
  id: string;
  email: string;
  full_name: string | null;
  plan: string;
  status: string;
  access_status: string;
}

interface PreviewData {
  campaigns: number;
  brands: number;
  emailSequences: number;
  emailClicks: number;
  campaignPricing: number;
  pitchDocuments: number;
  invoices: number;
  invoiceReminders: number;
  deals: number;
  content: number;
  millieConversations: number;
  millieProfiles: number;
  aiRateLimits: number;
  emailProviders: number;
  userInfo: {
    userId: string;
    email: string;
    fullName: string;
    plan: string;
    accessStatus: string;
    isTrial: boolean;
    trialEndsAt: string | null;
    contactsUsed: number;
    contactsLimit: number;
    emailsUsed: number;
    emailsLimit: number;
    aiCreditsUsed: number;
    aiCreditsLimit: number;
    lastActivity: string | null;
  };
}

interface ResetToggles {
  resetOutreach: boolean;
  resetContacts: boolean;
  resetAiDrafts: boolean;
  resetDealTracker: boolean;
  resetInvoices: boolean;
  resetContent: boolean;
  resetUsageCounters: boolean;
  resetOnboardingState: boolean;
  resetEmailProviders: boolean;
  resetAiRateLimits: boolean;
}

interface ResetUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AppUser | null;
  onResetComplete: () => void;
}

const defaultToggles: ResetToggles = {
  resetOutreach: true,
  resetContacts: true,
  resetAiDrafts: true,
  resetDealTracker: true,
  resetInvoices: true,
  resetContent: true,
  resetUsageCounters: true,
  resetOnboardingState: true,
  resetEmailProviders: false,
  resetAiRateLimits: true,
};

export function ResetUserDialog({ open, onOpenChange, user, onResetComplete }: ResetUserDialogProps) {
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [toggles, setToggles] = useState<ResetToggles>(defaultToggles);
  const [confirmCheckbox, setConfirmCheckbox] = useState(false);
  const [confirmationInput, setConfirmationInput] = useState("");
  const [reason, setReason] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [result, setResult] = useState<{ auditLogId: string; timestamp: string; deletedCounts: Record<string, number> } | null>(null);

  const expectedConfirmation = user ? `RESET ${user.email}` : "";
  const isConfirmationValid = confirmationInput === expectedConfirmation;
  const canReset = confirmCheckbox && isConfirmationValid && !resetting;

  useEffect(() => {
    if (open && user) {
      fetchPreview();
      // Reset state when opening
      setConfirmCheckbox(false);
      setConfirmationInput("");
      setReason("");
      setResetComplete(false);
      setResult(null);
      setToggles(defaultToggles);
    }
  }, [open, user]);

  const fetchPreview = async () => {
    if (!user) return;
    
    setLoadingPreview(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("No session");
      }

      const response = await supabase.functions.invoke("admin-reset-user-preview", {
        body: { userId: user.id },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      setPreview(response.data);
    } catch (error) {
      console.error("Failed to fetch preview:", error);
      toast.error("Failed to load user data preview");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleReset = async () => {
    if (!user || !canReset) return;

    setResetting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error("No session");
      }

      const response = await supabase.functions.invoke("admin-reset-user-data", {
        body: {
          userId: user.id,
          confirmationString: confirmationInput,
          toggles,
          reason: reason || undefined
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (response.data.error) {
        throw new Error(response.data.error);
      }

      setResult({
        auditLogId: response.data.auditLogId,
        timestamp: response.data.timestamp,
        deletedCounts: response.data.deletedCounts
      });
      setResetComplete(true);
      toast.success(`Successfully reset data for ${user.email}`);
      onResetComplete();
    } catch (error) {
      console.error("Failed to reset user:", error);
      toast.error(error instanceof Error ? error.message : "Failed to reset user data");
    } finally {
      setResetting(false);
    }
  };

  const handleToggle = (key: keyof ResetToggles) => {
    setToggles(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    return new Date(dateStr).toLocaleDateString();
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
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (resetting) return;
      onOpenChange(isOpen);
    }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onPointerDownOutside={(e) => resetting && e.preventDefault()} onEscapeKeyDown={(e) => resetting && e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Reset User Data
          </DialogTitle>
          <DialogDescription>
            This will permanently delete the selected user data. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {resetComplete && result ? (
          <div className="space-y-6 py-4">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle className="h-16 w-16 text-green-500 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Reset Completed Successfully</h3>
              <p className="text-muted-foreground">
                User data for {user.email} has been reset.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Completed at: {new Date(result.timestamp).toLocaleString()}
              </p>
            </div>
            
            <div className="rounded-lg border p-4 bg-muted/50">
              <h4 className="font-medium mb-3">Deleted Records Summary</h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {Object.entries(result.deletedCounts).map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-sm text-muted-foreground">
              Audit Log ID: <code className="bg-muted px-2 py-1 rounded">{result.auditLogId}</code>
            </div>

            <Button onClick={() => onOpenChange(false)} className="w-full">
              Close
            </Button>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            {/* User Summary Card */}
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-muted-foreground" />
                  <span className="font-medium">{preview?.userInfo?.fullName || user.full_name || "Unknown"}</span>
                </div>
                <Badge variant={getPlanBadgeVariant(preview?.userInfo?.plan || user.plan)}>
                  {(preview?.userInfo?.plan || user.plan).toUpperCase()}
                </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{user.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  <span>Status: {preview?.userInfo?.accessStatus || user.access_status}</span>
                </div>
                {preview?.userInfo && (
                  <>
                    <div>AI Credits: {preview.userInfo.aiCreditsUsed}/{preview.userInfo.aiCreditsLimit}</div>
                    <div>Emails: {preview.userInfo.emailsUsed}/{preview.userInfo.emailsLimit}</div>
                    <div>Contacts: {preview.userInfo.contactsUsed}/{preview.userInfo.contactsLimit}</div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>Last active: {formatDate(preview.userInfo.lastActivity)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Impact Preview */}
            <div className="rounded-lg border p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium">Data to be Deleted</h4>
                <Button variant="ghost" size="sm" onClick={fetchPreview} disabled={loadingPreview}>
                  <RefreshCw className={`h-4 w-4 mr-1 ${loadingPreview ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>
              
              {loadingPreview ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : preview ? (
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between"><span>Campaigns:</span><span className="font-medium">{preview.campaigns}</span></div>
                  <div className="flex justify-between"><span>Email Sequences:</span><span className="font-medium">{preview.emailSequences}</span></div>
                  <div className="flex justify-between"><span>Brands/Contacts:</span><span className="font-medium">{preview.brands}</span></div>
                  <div className="flex justify-between"><span>Email Clicks:</span><span className="font-medium">{preview.emailClicks}</span></div>
                  <div className="flex justify-between"><span>Invoices:</span><span className="font-medium">{preview.invoices}</span></div>
                  <div className="flex justify-between"><span>Deals:</span><span className="font-medium">{preview.deals}</span></div>
                  <div className="flex justify-between"><span>Content:</span><span className="font-medium">{preview.content}</span></div>
                  <div className="flex justify-between"><span>AI Conversations:</span><span className="font-medium">{preview.millieConversations}</span></div>
                  <div className="flex justify-between"><span>Pitch Documents:</span><span className="font-medium">{preview.pitchDocuments}</span></div>
                  <div className="flex justify-between"><span>Gmail Connection:</span><span className="font-medium">{preview.emailProviders}</span></div>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">Failed to load preview</p>
              )}
            </div>

            {/* Reset Toggles */}
            <div className="rounded-lg border p-4">
              <h4 className="font-medium mb-3">Reset Options</h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetOutreach" className="cursor-pointer">Reset outreach data (campaigns, emails, sequences)</Label>
                  <Switch id="resetOutreach" checked={toggles.resetOutreach} onCheckedChange={() => handleToggle("resetOutreach")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetContacts" className="cursor-pointer">Reset contacts/brands</Label>
                  <Switch id="resetContacts" checked={toggles.resetContacts} onCheckedChange={() => handleToggle("resetContacts")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetAiDrafts" className="cursor-pointer">Reset AI drafts/generations</Label>
                  <Switch id="resetAiDrafts" checked={toggles.resetAiDrafts} onCheckedChange={() => handleToggle("resetAiDrafts")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetDealTracker" className="cursor-pointer">Reset deal tracker</Label>
                  <Switch id="resetDealTracker" checked={toggles.resetDealTracker} onCheckedChange={() => handleToggle("resetDealTracker")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetInvoices" className="cursor-pointer">Reset Pittch invoices</Label>
                  <Switch id="resetInvoices" checked={toggles.resetInvoices} onCheckedChange={() => handleToggle("resetInvoices")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetContent" className="cursor-pointer">Reset content uploads</Label>
                  <Switch id="resetContent" checked={toggles.resetContent} onCheckedChange={() => handleToggle("resetContent")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetUsageCounters" className="cursor-pointer">Reset usage counters (to plan defaults)</Label>
                  <Switch id="resetUsageCounters" checked={toggles.resetUsageCounters} onCheckedChange={() => handleToggle("resetUsageCounters")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetOnboardingState" className="cursor-pointer">Reset onboarding state</Label>
                  <Switch id="resetOnboardingState" checked={toggles.resetOnboardingState} onCheckedChange={() => handleToggle("resetOnboardingState")} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="resetAiRateLimits" className="cursor-pointer">Reset AI rate limits</Label>
                  <Switch id="resetAiRateLimits" checked={toggles.resetAiRateLimits} onCheckedChange={() => handleToggle("resetAiRateLimits")} />
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <Label htmlFor="resetEmailProviders" className="cursor-pointer text-orange-600">Reset Gmail connection (careful!)</Label>
                  <Switch id="resetEmailProviders" checked={toggles.resetEmailProviders} onCheckedChange={() => handleToggle("resetEmailProviders")} />
                </div>
              </div>
            </div>

            {/* Reason Input */}
            <div>
              <Label htmlFor="reason">Reason for reset (optional)</Label>
              <Textarea
                id="reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., User requested fresh start, testing purposes, etc."
                className="mt-1"
              />
            </div>

            {/* Two-step Confirmation */}
            <div className="rounded-lg border border-destructive/50 p-4 bg-destructive/5">
              <h4 className="font-medium text-destructive mb-4">Confirm Reset</h4>
              
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="confirmCheckbox"
                    checked={confirmCheckbox}
                    onCheckedChange={(checked) => setConfirmCheckbox(checked === true)}
                  />
                  <Label htmlFor="confirmCheckbox" className="cursor-pointer text-sm">
                    I understand this action cannot be undone and will permanently delete the selected user data
                  </Label>
                </div>

                <div>
                  <Label htmlFor="confirmationInput" className="text-sm">
                    Type <code className="bg-muted px-2 py-1 rounded">{expectedConfirmation}</code> to confirm:
                  </Label>
                  <Input
                    id="confirmationInput"
                    value={confirmationInput}
                    onChange={(e) => setConfirmationInput(e.target.value)}
                    placeholder={expectedConfirmation}
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={resetting} className="flex-1">
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleReset}
                disabled={!canReset}
                className="flex-1"
              >
                {resetting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset User Data"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
