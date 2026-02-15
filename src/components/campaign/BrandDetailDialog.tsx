import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Globe, 
  Building2, 
  Users, 
  Calendar, 
  MapPin, 
  Lock, 
  LockOpen, 
  Mail, 
  ExternalLink,
  Check,
  Loader2,
  ChevronDown,
  ChevronUp,
  Linkedin
} from "lucide-react";
import { 
  SiInstagram, 
  SiTiktok, 
  SiX, 
  SiFacebook, 
  SiYoutube,
  SiPinterest 
} from "@icons-pack/react-simple-icons";
import BrandLogo from "@/components/BrandLogo";
import StarterUpgradeDialog from "@/components/StarterUpgradeDialog";
import { useBrandEnrichment, DecisionMaker } from "@/hooks/useBrandEnrichment";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSubscriptionContext } from "@/contexts/SubscriptionContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Decision maker passed from directory (simplified version)
interface DirectoryDecisionMaker {
  id: string;
  name: string | null;
  email: string | null;
  title: string | null;
}

interface Brand {
  id: string;
  name: string;
  logo_url?: string | null;
  website?: string | null;
  decision_maker_name?: string | null;
  decision_maker_title?: string | null;
  decision_maker_email?: string | null;
  region?: string | null;
  campaign_id: string;
  category?: string;
  products?: string | null;
  // Decision makers passed from directory (grouped brands)
  decisionMakers?: DirectoryDecisionMaker[];
}

interface BrandDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brand: Brand | null;
  isUnlocked: boolean;
  isContacted: boolean;
  onUnlock: (email: string, brandName: string) => Promise<{ success: boolean; message?: string }>;
  onSendPitch: (brand: Brand, decisionMakerId?: string) => void;
  refetchUnlocked: () => void;
}

const SocialLink = ({ 
  url, 
  icon: Icon, 
  label,
  color = "currentColor"
}: { 
  url: string | null; 
  icon: React.ElementType; 
  label: string;
  color?: string;
}) => {
  if (!url) return null;
  
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors text-sm"
      title={label}
    >
      <Icon size={18} color={color} />
      <span className="hidden sm:inline">{label}</span>
      <ExternalLink className="h-3 w-3 ml-auto opacity-50" />
    </a>
  );
};

const DecisionMakerRow = ({
  dm,
  isUnlocked,
  isContacted,
  onUnlock,
  onSendPitch,
  brandName
}: {
  dm: DecisionMaker;
  isUnlocked: boolean;
  isContacted: boolean;
  onUnlock: (email: string) => Promise<void>;
  onSendPitch: () => void;
  brandName: string;
}) => {
  const [unlocking, setUnlocking] = useState(false);

  const handleUnlock = async () => {
    if (!dm.email) return;
    setUnlocking(true);
    await onUnlock(dm.email);
    setUnlocking(false);
  };

  return (
    <div className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors space-y-2">
      {/* Row 1: Name + Title */}
      <div className="flex flex-col gap-0.5">
        <p className="font-medium text-sm">{dm.name || "Unknown"}</p>
        {dm.title && (
          <p className="text-xs text-muted-foreground">{dm.title}</p>
        )}
      </div>
      
      {/* Row 3: Region/Location */}
      {dm.location && (
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <MapPin className="h-3 w-3 shrink-0" />
          {dm.location}
        </p>
      )}
      
      {/* Row 4: Email or unlock button */}
      <div className="flex items-center gap-2 pt-1">
        {isContacted ? (
          <div className="flex items-center gap-1.5 text-green-600 text-xs">
            <Check className="h-3 w-3" />
            <span className="break-all">{dm.email}</span>
            <Badge variant="outline" className="text-xs text-green-600 border-green-200 bg-green-50 shrink-0">Contacted</Badge>
          </div>
        ) : isUnlocked ? (
          <span className="text-xs text-muted-foreground flex items-center gap-1.5 break-all">
            <Mail className="h-3 w-3 shrink-0" />
            {dm.email}
          </span>
        ) : dm.email ? (
          <Button 
            size="sm" 
            variant="outline" 
            className="gap-1.5 h-7 text-xs"
            onClick={handleUnlock}
            disabled={unlocking}
          >
            {unlocking ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <LockOpen className="h-3 w-3" />
            )}
            Get Email
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">No email available</span>
        )}
      </div>
    </div>
  );
};

// Props for checking unlock/contact status per email
interface BrandDetailContentProps extends Omit<BrandDetailDialogProps, 'open' | 'onOpenChange'> {
  checkIsUnlocked?: (email: string) => boolean;
  checkIsContacted?: (email: string) => boolean;
}

const BrandDetailContent = ({
  brand,
  isUnlocked,
  isContacted,
  onUnlock,
  onSendPitch,
  refetchUnlocked,
  checkIsUnlocked,
  checkIsContacted
}: BrandDetailContentProps) => {
  const { 
    enrichment, 
    decisionMakers: enrichmentDMs, 
    isLoading
  } = useBrandEnrichment(brand?.id || null);
  
  // Get subscription context for daily limit pre-check
  const { 
    dailyUnlockLimitReached, 
    remaining,
    refetch: refetchSubscription 
  } = useSubscriptionContext();
  
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [unlockedEmails, setUnlockedEmails] = useState<Set<string>>(new Set());
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const [limitInfo, setLimitInfo] = useState<{ type: 'unlocks' | 'emails'; limit: number }>({ type: 'unlocks', limit: 10 });

  if (!brand) return null;

  const description = enrichment?.description;
  const showDescriptionToggle = description && description.length > 200;

  const hasSocialLinks = enrichment && (
    enrichment.social_instagram ||
    enrichment.social_facebook ||
    enrichment.social_twitter ||
    enrichment.social_linkedin ||
    enrichment.social_tiktok ||
    enrichment.social_youtube ||
    enrichment.social_pinterest
  );

  // Merge decision makers from:
  // 1. Directory (brand.decisionMakers) - passed from grouped brands
  // 2. Enrichment API (enrichmentDMs) - from useBrandEnrichment
  // 3. Legacy single decision maker fields
  const effectiveDecisionMakers: DecisionMaker[] = (() => {
    const seen = new Set<string>();
    const result: DecisionMaker[] = [];

    // First, add from directory (these are from lead_pool grouping)
    if (brand.decisionMakers && brand.decisionMakers.length > 0) {
      for (const dm of brand.decisionMakers) {
        const key = dm.email || dm.name || dm.id;
        if (!seen.has(key)) {
          seen.add(key);
          result.push({
            id: dm.id,
            brand_id: brand.id,
            name: dm.name,
            title: dm.title,
            email: dm.email,
            linkedin_url: null,
            location: brand.region || null,
            is_primary: result.length === 0, // First one is primary
            created_at: new Date().toISOString()
          });
        }
      }
    }

    // Then add from enrichment API (may have additional data)
    if (enrichmentDMs.length > 0) {
      for (const dm of enrichmentDMs) {
        const key = dm.email || dm.name || dm.id;
        if (!seen.has(key)) {
          seen.add(key);
          result.push(dm);
        }
      }
    }

    // Finally, fallback to legacy single decision maker
    if (result.length === 0 && brand.decision_maker_name) {
      result.push({
        id: 'legacy',
        brand_id: brand.id,
        name: brand.decision_maker_name,
        title: brand.decision_maker_title || null,
        email: brand.decision_maker_email || null,
        linkedin_url: null,
        location: brand.region || null,
        is_primary: true,
        created_at: new Date().toISOString()
      });
    }

    return result;
  })();

  const handleUnlockEmail = async (email: string) => {
    // Pre-check: block if daily limit already reached
    if (dailyUnlockLimitReached) {
      toast.error("Daily Unlock Limit Reached");
      return;
    }
    
    const result = await onUnlock(email, brand.name);
    if (result.success) {
      // Show remaining daily unlocks if available
      const remainingDaily = (result as any).remaining?.daily;
      const remainingMsg = remainingDaily !== undefined 
        ? ` (${remainingDaily} remaining today)` 
        : '';
      toast.success(`Unlocked email for ${brand.name}${remainingMsg}`);
      setUnlockedEmails(prev => new Set(prev).add(email));
      refetchUnlocked();
      // Refresh subscription context to update daily limit state
      refetchSubscription();
    } else {
      // Check for limit-related errors
      const errorCode = (result as any).error || '';
      const message = result.message || '';
      
      // Specific check for daily limit error
      if (errorCode === 'DAILY_LIMIT_REACHED' || message.toLowerCase().includes('daily limit')) {
        toast.error("Daily Unlock Limit Reached");
        // Refresh subscription context to sync state
        refetchSubscription();
      } else if (errorCode.includes('LIMIT') || message.toLowerCase().includes('limit')) {
        // Monthly limit or other limit
        const limitMatch = message.match(/(\d+)/);
        const limit = limitMatch ? parseInt(limitMatch[1], 10) : 10;
        setLimitInfo({ type: 'unlocks', limit });
        setShowUpgradeDialog(true);
      } else {
        toast.error(result.message || "Failed to unlock email");
      }
    }
  };

  // Check if a specific email is unlocked
  const isEmailUnlocked = (email: string | null): boolean => {
    if (!email) return false;
    if (unlockedEmails.has(email)) return true;
    if (checkIsUnlocked) return checkIsUnlocked(email);
    return isUnlocked;
  };

  // Check if a specific email is contacted
  const isEmailContacted = (email: string | null): boolean => {
    if (!email) return false;
    if (checkIsContacted) return checkIsContacted(email);
    return isContacted;
  };

  // Check if any email is unlocked (for the main unlock button)
  const anyEmailUnlocked = effectiveDecisionMakers.some(dm => isEmailUnlocked(dm.email));

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex items-start gap-4">
        <BrandLogo 
          name={brand.name} 
          logoUrl={brand.logo_url} 
          website={brand.website}
          size="lg"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold">{brand.name}</h2>
            {enrichment && (
              <Badge variant="secondary" className="gap-1">
                <Check className="h-3 w-3" />
                Verified
              </Badge>
            )}
          </div>
          
          {brand.website && (
            <a 
              href={brand.website.startsWith('http') ? brand.website : `https://${brand.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:underline flex items-center gap-1 mt-1"
            >
              <Globe className="h-3 w-3" />
              {brand.website.replace(/^https?:\/\//, '').replace(/^www\./, '')}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          
          <div className="flex flex-wrap gap-2 mt-2">
            {(enrichment?.industry || brand.category) && (
              <Badge variant="outline" className="gap-1">
                <Building2 className="h-3 w-3" />
                {enrichment?.industry || brand.category}
              </Badge>
            )}
            {enrichment?.country && (
              <Badge variant="outline" className="gap-1">
                <MapPin className="h-3 w-3" />
                {enrichment.country}
              </Badge>
            )}
            {enrichment?.founded_year && (
              <Badge variant="outline" className="gap-1">
                <Calendar className="h-3 w-3" />
                Founded {enrichment.founded_year}
              </Badge>
            )}
            {enrichment?.employee_count && (
              <Badge variant="outline" className="gap-1">
                <Users className="h-3 w-3" />
                {enrichment.employee_count} employees
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Loading state for enrichment */}
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      )}

      {/* About Section */}
      {description && !isLoading && (
        <div className="space-y-2">
          <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">About</h3>
          <p className={cn(
            "text-sm leading-relaxed",
            !showFullDescription && showDescriptionToggle && "line-clamp-3"
          )}>
            {description}
          </p>
          {showDescriptionToggle && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-auto p-0 text-primary"
              onClick={() => setShowFullDescription(!showFullDescription)}
            >
              {showFullDescription ? (
                <><ChevronUp className="h-4 w-4 mr-1" />Show less</>
              ) : (
                <><ChevronDown className="h-4 w-4 mr-1" />Show more</>
              )}
            </Button>
          )}
        </div>
      )}

      {/* Social Media Section */}
      {hasSocialLinks && !isLoading && (
        <div className="space-y-2">
          <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Social Media</h3>
          <div className="flex flex-wrap gap-2">
            <SocialLink url={enrichment.social_instagram} icon={SiInstagram} label="Instagram" color="#E4405F" />
            <SocialLink url={enrichment.social_tiktok} icon={SiTiktok} label="TikTok" color="#000000" />
            <SocialLink url={enrichment.social_twitter} icon={SiX} label="X" color="#000000" />
            <SocialLink url={enrichment.social_facebook} icon={SiFacebook} label="Facebook" color="#1877F2" />
            <SocialLink url={enrichment.social_linkedin} icon={Linkedin} label="LinkedIn" color="#0A66C2" />
            <SocialLink url={enrichment.social_youtube} icon={SiYoutube} label="YouTube" color="#FF0000" />
            <SocialLink url={enrichment.social_pinterest} icon={SiPinterest} label="Pinterest" color="#BD081C" />
          </div>
        </div>
      )}

      <Separator />

      {/* Decision Makers Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
            Decision Makers ({effectiveDecisionMakers.length})
          </h3>
          {!anyEmailUnlocked && effectiveDecisionMakers.length > 0 && (
            <Badge variant="outline" className="gap-1">
              <Lock className="h-3 w-3" />
              Emails Hidden
            </Badge>
          )}
        </div>
        
        {effectiveDecisionMakers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No decision makers found for this brand.</p>
        ) : (
          <div className="space-y-2">
            {effectiveDecisionMakers.map((dm, index) => (
              <DecisionMakerRow
                key={dm.id || `dm-${index}`}
                dm={dm}
                isUnlocked={isEmailUnlocked(dm.email)}
                isContacted={isEmailContacted(dm.email)}
                onUnlock={handleUnlockEmail}
                onSendPitch={() => onSendPitch(brand, dm.id !== 'legacy' ? dm.id : undefined)}
                brandName={brand.name}
              />
            ))}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-4">
        {!anyEmailUnlocked ? (
          <Button 
            className="flex-1 gap-2" 
            onClick={() => {
              // Unlock the first email with an email address
              const firstWithEmail = effectiveDecisionMakers.find(dm => dm.email);
              if (firstWithEmail?.email) {
                handleUnlockEmail(firstWithEmail.email);
              }
            }}
            disabled={!effectiveDecisionMakers.some(dm => dm.email)}
          >
            <LockOpen className="h-4 w-4" />
            Unlock Brand
          </Button>
        ) : (
          <Button 
            className="flex-1 gap-2"
            onClick={() => onSendPitch(brand)}
          >
          <Mail className="h-4 w-4" />
            Send Pitch
          </Button>
        )}
      </div>

      <StarterUpgradeDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        limitType={limitInfo.type}
        limitReached={limitInfo.limit}
      />
    </div>
  );
};

interface BrandDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brand: Brand | null;
  isUnlocked: boolean;
  isContacted: boolean;
  onUnlock: (email: string, brandName: string) => Promise<{ success: boolean; message?: string }>;
  onSendPitch: (brand: Brand, decisionMakerId?: string) => void;
  refetchUnlocked: () => void;
  // Optional per-email status checkers for multi-contact brands
  checkIsUnlocked?: (email: string) => boolean;
  checkIsContacted?: (email: string) => boolean;
}

const BrandDetailDialog = (props: BrandDetailDialogProps) => {
  const { open, onOpenChange, brand, checkIsUnlocked, checkIsContacted } = props;
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[90vh] rounded-t-2xl pb-safe">
          <SheetHeader className="pb-4">
            <SheetTitle className="sr-only">Brand Details</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto max-h-[calc(90vh-100px)]">
            <BrandDetailContent {...props} checkIsUnlocked={checkIsUnlocked} checkIsContacted={checkIsContacted} />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="sr-only">Brand Details</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-100px)] pr-4">
          <BrandDetailContent {...props} checkIsUnlocked={checkIsUnlocked} checkIsContacted={checkIsContacted} />
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default BrandDetailDialog;
