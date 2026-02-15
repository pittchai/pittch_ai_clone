import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, Save, Loader2, CreditCard, Zap, Mail, Users, Shield, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PLAN_LIMITS as CENTRAL_PLAN_LIMITS } from "@/config/pricing";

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

interface EditSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AppUser | null;
  onSaveComplete: () => void;
}

// Trial limits for starter plans (first 72 hours)
const STARTER_TRIAL_LIMITS = { contacts: 10, emails: 10, emailsDaily: 10, aiCredits: 10, unlocks: 10, unlocksDaily: 10 };

const PLAN_LIMITS = {
  free: { contacts: 0, emails: 0, emailsDaily: 0, aiCredits: 0, unlocks: 0, unlocksDaily: 0 },
  starter: STARTER_TRIAL_LIMITS,
  starter_growth: STARTER_TRIAL_LIMITS,
  starter_pro: STARTER_TRIAL_LIMITS,
  growth: { 
    contacts: CENTRAL_PLAN_LIMITS.growth.contacts,      // 1000
    emails: CENTRAL_PLAN_LIMITS.growth.emails,          // 1000
    emailsDaily: CENTRAL_PLAN_LIMITS.growth.dailyLimit, // 100
    aiCredits: CENTRAL_PLAN_LIMITS.growth.aiCredits,    // 500
    unlocks: CENTRAL_PLAN_LIMITS.growth.contacts,       // 1000 (matches contacts)
    unlocksDaily: 100 
  },
  pro: { 
    contacts: CENTRAL_PLAN_LIMITS.pro.contacts,         // 3000
    emails: CENTRAL_PLAN_LIMITS.pro.emails,             // 3000
    emailsDaily: CENTRAL_PLAN_LIMITS.pro.dailyLimit,    // 100
    aiCredits: CENTRAL_PLAN_LIMITS.pro.aiCredits,       // 1500
    unlocks: CENTRAL_PLAN_LIMITS.pro.contacts,          // 3000 (matches contacts)
    unlocksDaily: 100 
  },
};

export function EditSubscriptionDialog({ open, onOpenChange, user, onSaveComplete }: EditSubscriptionDialogProps) {
  const [saving, setSaving] = useState(false);
  
  // Form state
  const [plan, setPlan] = useState<string>("free");
  const [accessStatus, setAccessStatus] = useState<string>("pending_subscription");
  const [isTrial, setIsTrial] = useState(false);
  
  // Limits
  const [emailsLimit, setEmailsLimit] = useState(0);
  const [aiCreditsLimit, setAiCreditsLimit] = useState(0);
  const [contactsLimit, setContactsLimit] = useState(0);
  const [unlocksLimit, setUnlocksLimit] = useState(0);
  
  // Usage (reset options)
  const [emailsUsed, setEmailsUsed] = useState(0);
  const [aiCreditsUsed, setAiCreditsUsed] = useState(0);
  const [contactsUsed, setContactsUsed] = useState(0);
  const [unlocksUsed, setUnlocksUsed] = useState(0);

  // Populate form when user changes
  useEffect(() => {
    if (user) {
      setPlan(user.plan);
      setAccessStatus(user.access_status);
      setIsTrial(user.is_trial);
      setEmailsLimit(user.emails_limit);
      setAiCreditsLimit(user.ai_credits_limit);
      setContactsLimit(user.contacts_limit);
      setUnlocksLimit(user.unlocks_limit);
      setEmailsUsed(user.emails_used);
      setAiCreditsUsed(user.ai_credits_used);
      setContactsUsed(user.contacts_used);
      setUnlocksUsed(user.unlocks_used);
    }
  }, [user]);

  // Apply plan defaults when plan changes
  const applyPlanDefaults = (newPlan: string) => {
    const limits = PLAN_LIMITS[newPlan as keyof typeof PLAN_LIMITS] || PLAN_LIMITS.free;
    setEmailsLimit(limits.emails);
    setAiCreditsLimit(limits.aiCredits);
    setContactsLimit(limits.contacts);
    setUnlocksLimit(limits.unlocks);
  };

  const handleSave = async () => {
    if (!user) return;

    setSaving(true);

    try {
      const { error } = await supabase
        .from('subscriptions')
        .update({
          plan: plan as "free" | "growth" | "pro" | "starter",
          access_status: accessStatus,
          is_trial: isTrial,
          emails_limit: emailsLimit,
          ai_credits_limit: aiCreditsLimit,
          contacts_limit: contactsLimit,
          unlocks_limit: unlocksLimit,
          emails_used: emailsUsed,
          ai_credits_used: aiCreditsUsed,
          contacts_used: contactsUsed,
          unlocks_used: unlocksUsed,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id);

      if (error) throw error;

      toast.success(`Subscription updated for ${user.email}`);
      onSaveComplete();
      onOpenChange(false);
    } catch (err) {
      console.error("Save failed:", err);
      toast.error(err instanceof Error ? err.message : "Failed to update subscription");
    } finally {
      setSaving(false);
    }
  };

  const resetAllUsage = () => {
    setEmailsUsed(0);
    setAiCreditsUsed(0);
    setContactsUsed(0);
    setUnlocksUsed(0);
  };

  const getAccessStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-green-500";
      case "trial": return "bg-yellow-500";
      case "payment_failed": return "bg-red-500";
      case "canceled": return "bg-gray-500";
      default: return "bg-orange-500";
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Edit Subscription
          </DialogTitle>
          <DialogDescription>
            Manually update subscription details for {user.email}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* User Info Summary */}
          <div className="rounded-lg border p-3 bg-muted/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{user.full_name || user.email}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
              <Badge variant={user.plan === 'pro' ? 'default' : user.plan === 'growth' ? 'secondary' : 'outline'}>
                {user.plan.toUpperCase()}
              </Badge>
            </div>
            {user.stripe_customer_id && (
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <CreditCard className="h-3 w-3" />
                <span>{user.stripe_customer_id}</span>
                <a 
                  href={`https://dashboard.stripe.com/customers/${user.stripe_customer_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="h-3 w-3" />
                  Stripe
                </a>
              </div>
            )}
          </div>

          <Separator />

          {/* Plan & Access Status */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select value={plan} onValueChange={(val) => {
                setPlan(val);
                applyPlanDefaults(val);
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="starter_growth">Starter Growth</SelectItem>
                  <SelectItem value="starter_pro">Starter Pro</SelectItem>
                  <SelectItem value="growth">Growth</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Access Status</Label>
              <Select value={accessStatus} onValueChange={setAccessStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getAccessStatusColor('active')}`} />
                      Active
                    </div>
                  </SelectItem>
                  <SelectItem value="pending_subscription">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getAccessStatusColor('pending_subscription')}`} />
                      Pending Subscription
                    </div>
                  </SelectItem>
                  <SelectItem value="payment_failed">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getAccessStatusColor('payment_failed')}`} />
                      Payment Failed
                    </div>
                  </SelectItem>
                  <SelectItem value="canceled">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getAccessStatusColor('canceled')}`} />
                      Canceled
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Warning for granting access without Stripe */}
          {accessStatus === 'active' && !user.stripe_customer_id && (
            <div className="rounded-lg border border-yellow-500/50 p-3 bg-yellow-500/10">
              <div className="flex items-center gap-2 text-yellow-700 text-sm">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                <span>Granting access without a Stripe subscription. Use with caution.</span>
              </div>
            </div>
          )}

          <Separator />

          {/* Limits Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">Monthly Limits</Label>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => applyPlanDefaults(plan)}
              >
                Apply {plan} defaults
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm">
                  <Mail className="h-3 w-3" /> Emails Limit
                </Label>
                <Input 
                  type="number" 
                  value={emailsLimit} 
                  onChange={(e) => setEmailsLimit(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm">
                  <Zap className="h-3 w-3" /> AI Credits Limit
                </Label>
                <Input 
                  type="number" 
                  value={aiCreditsLimit} 
                  onChange={(e) => setAiCreditsLimit(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm">
                  <Users className="h-3 w-3" /> Contacts Limit
                </Label>
                <Input 
                  type="number" 
                  value={contactsLimit} 
                  onChange={(e) => setContactsLimit(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm">
                  <Shield className="h-3 w-3" /> Unlocks Limit
                </Label>
                <Input 
                  type="number" 
                  value={unlocksLimit} 
                  onChange={(e) => setUnlocksLimit(parseInt(e.target.value) || 0)}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Usage Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">Current Usage</Label>
              <Button 
                variant="outline" 
                size="sm"
                onClick={resetAllUsage}
              >
                Reset All to 0
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Mail className="h-3 w-3" /> Emails Used
                </Label>
                <Input 
                  type="number" 
                  value={emailsUsed} 
                  onChange={(e) => setEmailsUsed(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Zap className="h-3 w-3" /> AI Credits Used
                </Label>
                <Input 
                  type="number" 
                  value={aiCreditsUsed} 
                  onChange={(e) => setAiCreditsUsed(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Users className="h-3 w-3" /> Contacts Used
                </Label>
                <Input 
                  type="number" 
                  value={contactsUsed} 
                  onChange={(e) => setContactsUsed(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Shield className="h-3 w-3" /> Unlocks Used
                </Label>
                <Input 
                  type="number" 
                  value={unlocksUsed} 
                  onChange={(e) => setUnlocksUsed(parseInt(e.target.value) || 0)}
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}