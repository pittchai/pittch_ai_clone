import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Unlock, Lock, Loader2, AlertTriangle, CheckCircle2, Search, Clock } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { useDailyResetCountdown } from "@/hooks/useDailyResetCountdown";
import { useActionGate } from "@/hooks/useActionGate";
import BrandLogo from "@/components/BrandLogo";
import StarterUpgradeDialog from "@/components/StarterUpgradeDialog";
import UpgradeModal from "@/components/upgrade/UpgradeModal";

interface Brand {
  id: string;
  name: string;
  decision_maker_email: string | null;
  decision_maker_name: string | null;
  decision_maker_title: string | null;
  logo_url: string | null;
  website: string | null;
}

interface UnlockEmailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brands: Brand[];
  onSuccess: () => void;
  isUnlocked: (email: string) => boolean;
  isContacted: (email: string) => boolean;
  unlockEmails: (emails: Array<{ email: string; brandName: string }>) => Promise<{
    success: boolean;
    unlocked: number;
    alreadyUnlocked: number;
    message: string;
    remaining?: { daily: number; monthly: number };
    error?: string;
  }>;
  refetchUnlocked: () => Promise<void>;
}

type FilterType = 'all' | 'locked' | 'unlocked' | 'contacted';

const UnlockEmailsDialog = ({
  open,
  onOpenChange,
  brands,
  onSuccess,
  isUnlocked,
  isContacted,
  unlockEmails,
  refetchUnlocked
}: UnlockEmailsDialogProps) => {
  const [selectedBrandIds, setSelectedBrandIds] = useState<Set<string>>(new Set());
  const [unlocking, setUnlocking] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [isOpening, setIsOpening] = useState(true);
  const [activeBulkOption, setActiveBulkOption] = useState<number | null>(null);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  
  // Action gating for free users
  const { checkAndGate, showUpgradeModal, blockedAction, setShowUpgradeModal } = useActionGate();

  // Show brief loading state when dialog opens
  useEffect(() => {
    if (open) {
      setIsOpening(true);
      const timer = setTimeout(() => setIsOpening(false), 350);
      return () => clearTimeout(timer);
    }
  }, [open]);
  
  const { 
    plan, 
    limits, 
    usage, 
    remaining,
    isTrial,
    isStarterTrial,
    refetch: refetchSubscription 
  } = useSubscription();

  const countdown = useDailyResetCountdown();

  // Get unlock limits from subscription
  const unlocksDailyLimit = limits.unlocksDaily;
  const unlocksMonthlyLimit = limits.unlocks;
  const unlocksDailyUsed = usage.unlocksDailyUsed;
  const unlocksMonthlyUsed = usage.unlocksUsed;
  
  const remainingDaily = Math.max(0, unlocksDailyLimit - unlocksDailyUsed);
  const remainingMonthly = Math.max(0, unlocksMonthlyLimit - unlocksMonthlyUsed);
  // For starter trial users, only consider total limit (no daily breakdown)
  const effectiveRemaining = isStarterTrial ? remainingMonthly : Math.min(remainingDaily, remainingMonthly);
  const isDailyLimitReached = !isStarterTrial && remainingDaily === 0;

  // Auto-show upgrade dialog when starter trial limit is reached
  useEffect(() => {
    if (isStarterTrial && effectiveRemaining === 0 && open && !isOpening) {
      setShowUpgradeDialog(true);
    }
  }, [isStarterTrial, effectiveRemaining, open, isOpening]);

  // Filter brands with emails
  const brandsWithEmail = useMemo(() => 
    brands.filter(b => b.decision_maker_email && b.decision_maker_email.trim() !== ''),
    [brands]
  );

  // Search filter helper
  const matchesSearch = (brand: Brand) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      brand.name.toLowerCase().includes(query) ||
      brand.decision_maker_name?.toLowerCase().includes(query) ||
      brand.decision_maker_email?.toLowerCase().includes(query)
    );
  };

  // Previously contacted brands are auto-unlocked
  const contactedBrands = useMemo(() => 
    brandsWithEmail.filter(b => isContacted(b.decision_maker_email!) && matchesSearch(b)),
    [brandsWithEmail, isContacted, searchQuery]
  );

  // Explicitly unlocked but not contacted
  const manuallyUnlockedBrands = useMemo(() =>
    brandsWithEmail.filter(b => isUnlocked(b.decision_maker_email!) && !isContacted(b.decision_maker_email!) && matchesSearch(b)),
    [brandsWithEmail, isUnlocked, isContacted, searchQuery]
  );

  // Truly locked - not contacted and not explicitly unlocked
  const lockedBrands = useMemo(() => 
    brandsWithEmail.filter(b => !isUnlocked(b.decision_maker_email!) && matchesSearch(b)),
    [brandsWithEmail, isUnlocked, searchQuery]
  );

  // Determine which brands to show based on filter type
  const getVisibleSections = () => {
    switch (filterType) {
      case 'locked':
        return { showContacted: false, showUnlocked: false, showLocked: true };
      case 'unlocked':
        return { showContacted: false, showUnlocked: true, showLocked: false };
      case 'contacted':
        return { showContacted: true, showUnlocked: false, showLocked: false };
      default:
        return { showContacted: true, showUnlocked: true, showLocked: true };
    }
  };

  const visibleSections = getVisibleSections();

  const unlockedBrandsCount = contactedBrands.length + manuallyUnlockedBrands.length;

  // Max selectable based on remaining quota
  const maxSelectable = Math.min(lockedBrands.length, effectiveRemaining);

  // Usage percentages for progress bars
  const dailyPercent = unlocksDailyLimit > 0 ? (unlocksDailyUsed / unlocksDailyLimit) * 100 : 0;
  const monthlyPercent = unlocksMonthlyLimit > 0 ? (unlocksMonthlyUsed / unlocksMonthlyLimit) * 100 : 0;
  const showWarning = dailyPercent >= 80 || monthlyPercent >= 80;

  const toggleBrand = (brandId: string) => {
    setSelectedBrandIds(prev => {
      const next = new Set(prev);
      if (next.has(brandId)) {
        next.delete(brandId);
      } else if (next.size < effectiveRemaining) {
        next.add(brandId);
      } else {
        toast.error(`You can only unlock ${effectiveRemaining} more emails today`);
      }
      return next;
    });
  };

  const selectBulk = (count: number) => {
    const toSelect = lockedBrands.slice(0, Math.min(count, effectiveRemaining));
    setSelectedBrandIds(new Set(toSelect.map(b => b.id)));
    setActiveBulkOption(count);
  };

  const deselectAll = () => {
    setSelectedBrandIds(new Set());
    setActiveBulkOption(null);
  };

  const handleUnlock = async () => {
    // Gate this action for free users
    if (!checkAndGate('unlock_email', { brandIds: Array.from(selectedBrandIds) })) {
      return;
    }
    
    if (selectedBrandIds.size === 0) {
      toast.error("Please select at least one email to unlock");
      return;
    }

    setUnlocking(true);
    try {
      const emailsToUnlock = lockedBrands
        .filter(b => selectedBrandIds.has(b.id))
        .map(b => ({
          email: b.decision_maker_email!,
          brandName: b.name
        }));

      const result = await unlockEmails(emailsToUnlock);

      if (result.success) {
        toast.success(result.message);
        await refetchSubscription();
        await refetchUnlocked();
        setSelectedBrandIds(new Set());
        onSuccess();
        onOpenChange(false);
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      console.error("Unlock error:", error);
      toast.error("Failed to unlock emails");
    } finally {
      setUnlocking(false);
    }
  };

  // Bulk options for quick selection
  const bulkOptions = [25, 50, 100];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Unlock className="h-5 w-5" />
            Unlock Emails
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2">
          {isOpening ? (
            /* Loading Skeleton */
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Usage Stats Skeleton */}
              <div className="space-y-3 p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                </div>
                <div className="h-2 bg-muted rounded animate-pulse" />
                <div className="flex items-center justify-between">
                  <div className="h-4 w-28 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                </div>
                <div className="h-2 bg-muted rounded animate-pulse" />
              </div>

              {/* Search Skeleton */}
              <div className="space-y-3">
                <div className="h-10 bg-muted rounded animate-pulse" />
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="h-8 w-16 bg-muted rounded animate-pulse" />
                  ))}
                </div>
              </div>

              {/* Brand List Skeleton */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                  <div className="h-5 w-20 bg-muted rounded animate-pulse" />
                </div>
                <div className="border rounded-lg p-2 space-y-1">
                  {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="flex items-center gap-3 p-2 rounded-md">
                      <div className="h-4 w-4 bg-muted rounded animate-pulse" />
                      <div className="h-8 w-8 bg-muted rounded-full animate-pulse" />
                      <div className="flex-1 space-y-1">
                        <div className="h-4 bg-muted rounded w-1/2 animate-pulse" />
                        <div className="h-3 bg-muted rounded w-1/3 animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
          <>
          {/* Usage Stats */}
          <div className="space-y-3 p-3 bg-muted/50 rounded-lg">
            {/* Only show daily unlocks for non-starter trial users */}
            {!isStarterTrial && (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span>Today's Unlocks</span>
                  <span className="font-medium">{unlocksDailyUsed} / {unlocksDailyLimit}</span>
                </div>
                <Progress 
                  value={dailyPercent} 
                  className={`h-2 ${dailyPercent >= 80 && dailyPercent < 100 ? '[&>div]:bg-amber-500' : ''} ${dailyPercent >= 100 ? '[&>div]:bg-destructive' : ''}`}
                />
                
                {/* Always show countdown timer below Today's Unlocks */}
                {countdown && (
                  <div className="flex items-center gap-1.5 text-xs text-destructive -mt-1">
                    <Clock className="h-3 w-3" />
                    <span>Resets in {countdown.formatted}</span>
                    <span className="text-destructive/70">
                      ({countdown.resetTimeLocal})
                    </span>
                  </div>
                )}
              </>
            )}
            
            <div className="flex items-center justify-between text-sm">
              <span>{isStarterTrial ? 'Trial Unlocks' : 'Monthly Unlocks'}</span>
              <span className="font-medium">{unlocksMonthlyUsed} / {unlocksMonthlyLimit}</span>
            </div>
            <Progress 
              value={monthlyPercent}
              className={`h-2 ${monthlyPercent >= 80 && monthlyPercent < 100 ? '[&>div]:bg-amber-500' : ''} ${monthlyPercent >= 100 ? '[&>div]:bg-destructive' : ''}`}
            />
          </div>

          {/* Countdown Timer - only show when approaching limit but not reached (NOT for starter trial) */}
          {!isStarterTrial && showWarning && effectiveRemaining > 0 && dailyPercent >= 80 && !isDailyLimitReached && countdown && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
              <Clock className="h-4 w-4 text-blue-500 flex-shrink-0" />
              <p className="text-sm text-blue-600">
                Daily limit resets in <span className="font-mono font-medium">{countdown.formatted}</span>
              </p>
            </div>
          )}

          {/* Warning Banner */}
          {showWarning && effectiveRemaining > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30">
              <AlertTriangle className="h-4 w-4 text-warning flex-shrink-0" />
              <p className="text-sm text-warning">
                You're approaching your unlock limit. {effectiveRemaining} remaining.
              </p>
            </div>
          )}

          {/* Daily limit reached - Success banner for paid users, upgrade prompt for free users */}
          {isDailyLimitReached && (
            effectiveRemaining === 0 && unlocksDailyLimit === 0 ? (
              // Free user with 0 limit - show upgrade prompt with unlock_email copy
              <div className="flex flex-col gap-2 p-3 rounded-lg bg-primary/10 border border-primary/30">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary flex-shrink-0" />
                  <p className="text-sm font-medium text-primary">
                    Unlock real decision-maker emails
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Access verified contacts from brands actively working with creators.
                </p>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => setShowUpgradeDialog(true)}
                  className="w-full mt-1"
                >
                  Upgrade to unlock emails
                </Button>
              </div>
            ) : !isStarterTrial && (
              // Paid user who hit their daily limit - show success message
              <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-700">
                    You've unlocked {unlocksDailyLimit} emails today!
                  </p>
                  <p className="text-xs text-green-600 flex items-center gap-1 mt-0.5">
                    <Clock className="h-3 w-3" />
                    Resets in {countdown?.formatted || 'calculating...'}
                  </p>
                </div>
              </div>
            )
          )}

          {/* Starter trial limit reached - show upgrade prompt */}
          {isStarterTrial && effectiveRemaining === 0 && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-destructive flex-shrink-0" />
                <p className="text-sm text-destructive">
                  Trial unlock limit reached. Upgrade to continue.
                </p>
              </div>
              <Button
                size="sm"
                variant="default"
                onClick={() => setShowUpgradeDialog(true)}
                className="flex-shrink-0"
              >
                Upgrade Now
              </Button>
            </div>
          )}

          {/* Monthly limit reached - only show if daily limit is NOT the issue (NOT for starter trial) */}
          {!isStarterTrial && effectiveRemaining === 0 && !isDailyLimitReached && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-destructive flex-shrink-0" />
                <p className="text-sm text-destructive">
                  Monthly unlock limit reached.
                </p>
              </div>
              <Button
                size="sm"
                variant="default"
                onClick={() => setShowUpgradeDialog(true)}
                className="flex-shrink-0"
              >
                Upgrade Now
              </Button>
            </div>
          )}

          {/* Search and Filter */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'locked', 'unlocked', 'contacted'] as FilterType[]).map((type) => (
                <Button
                  key={type}
                  type="button"
                  variant={filterType === type ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterType(type)}
                  className="capitalize"
                >
                  {type}
                </Button>
              ))}
            </div>
          </div>

          {/* Bulk Selection Options */}
          {effectiveRemaining > 0 && lockedBrands.length > 0 && filterType !== 'contacted' && filterType !== 'unlocked' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {bulkOptions.filter(count => count <= maxSelectable).map(count => (
                  <Button
                    key={count}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => selectBulk(count)}
                    className={activeBulkOption === count 
                      ? "bg-orange-100 border-orange-400 text-orange-600 hover:bg-orange-100 hover:text-orange-600" 
                      : ""
                    }
                  >
                    Select {Math.min(count, lockedBrands.length)}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={deselectAll}
                  disabled={selectedBrandIds.size === 0}
                >
                  Clear
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Quick select, then adjust: deselect any or add more manually
              </p>
            </div>
          )}

          {/* Contact Selection List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                {contactedBrands.length > 0 && <span className="text-green-500">{contactedBrands.length} contacted</span>}
                {contactedBrands.length > 0 && manuallyUnlockedBrands.length > 0 && <span> • </span>}
                {manuallyUnlockedBrands.length > 0 && <span className="text-blue-500">{manuallyUnlockedBrands.length} unlocked</span>}
              </span>
              <Badge variant="outline">
                {selectedBrandIds.size} selected
              </Badge>
            </div>

            <ScrollArea className="h-[280px] border rounded-lg">
              <div className="p-2 space-y-1">
                {/* Contacted brands (grandfathered) */}
                {visibleSections.showContacted && contactedBrands.map(brand => (
                  <div
                    key={brand.id}
                    className="flex items-center gap-3 p-2 rounded-md bg-green-500/5"
                  >
                    <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                    <BrandLogo 
                      name={brand.name} 
                      logoUrl={brand.logo_url} 
                      website={brand.website}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{brand.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {brand.decision_maker_email}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600">
                      Contacted
                    </Badge>
                  </div>
                ))}

                {/* Manually unlocked brands */}
                {visibleSections.showUnlocked && manuallyUnlockedBrands.map(brand => (
                  <div
                    key={brand.id}
                    className="flex items-center gap-3 p-2 rounded-md bg-blue-500/5"
                  >
                    <CheckCircle2 className="h-4 w-4 text-blue-500 flex-shrink-0" />
                    <BrandLogo 
                      name={brand.name} 
                      logoUrl={brand.logo_url} 
                      website={brand.website}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{brand.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {brand.decision_maker_email}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      Unlocked
                    </Badge>
                  </div>
                ))}

                {/* Locked brands */}
                {visibleSections.showLocked && lockedBrands.map(brand => {
                  const isSelected = selectedBrandIds.has(brand.id);
                  // Items are fully disabled when daily limit is reached
                  const isDisabled = isDailyLimitReached || (!isSelected && selectedBrandIds.size >= effectiveRemaining);

                  return (
                    <div
                      key={brand.id}
                      className={`flex items-center gap-3 p-2 rounded-md transition-colors ${
                        isDailyLimitReached 
                          ? 'opacity-50 cursor-not-allowed' 
                          : isDisabled 
                            ? 'opacity-50 cursor-pointer' 
                            : 'hover:bg-muted/50 cursor-pointer'
                      } ${isSelected ? 'bg-primary/5 border border-primary/20' : ''}`}
                      onClick={() => !isDailyLimitReached && !isDisabled && toggleBrand(brand.id)}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleBrand(brand.id)}
                        disabled={isDailyLimitReached || isDisabled}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <BrandLogo 
                        name={brand.name} 
                        logoUrl={brand.logo_url} 
                        website={brand.website}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{brand.name}</p>
                        <p className="text-xs text-muted-foreground truncate blur-sm select-none">
                          {brand.decision_maker_email?.replace(/(.{3}).*(@.*)/, '$1***$2')}
                        </p>
                      </div>
                      <Lock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    </div>
                  );
                })}

                {lockedBrands.length === 0 && unlockedBrandsCount > 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    <p>All emails are unlocked!</p>
                  </div>
                )}

                {brandsWithEmail.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Lock className="h-8 w-8 mx-auto mb-2" />
                    <p>No brands with emails found</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
          </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            {effectiveRemaining} unlock{effectiveRemaining !== 1 ? 's' : ''} remaining
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleUnlock}
              disabled={unlocking || selectedBrandIds.size === 0}
              className="gap-2"
            >
              {unlocking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Unlocking...
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  Unlock {selectedBrandIds.size} Email{selectedBrandIds.size !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>

        <StarterUpgradeDialog
          open={showUpgradeDialog}
          onOpenChange={setShowUpgradeDialog}
          limitType="unlocks"
          limitReached={unlocksMonthlyLimit}
        />
        
        {/* Free user upgrade modal */}
        {blockedAction && (
          <UpgradeModal
            open={showUpgradeModal}
            onOpenChange={setShowUpgradeModal}
            trigger={blockedAction}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default UnlockEmailsDialog;
