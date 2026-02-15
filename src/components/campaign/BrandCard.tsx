import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Lock, LockOpen, EyeOff, Globe, Check, Mail, ChevronDown, ChevronUp } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import UpgradePrompt from "@/components/UpgradePrompt";
import StarterUpgradeDialog from "@/components/StarterUpgradeDialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Brand {
  id: string;
  name: string;
  logo_url?: string | null;
  website?: string | null;
  decision_maker_name?: string | null;
  decision_maker_title?: string | null;
  decision_maker_email?: string | null;
  region?: string | null;
  products?: string | null;
  ai_content_idea?: string | null;
  ai_personalized_hook?: string | null;
}

interface BrandCardProps {
  brand: Brand;
  canView: boolean;
  emailContacted: boolean;
  emailUnlocked: boolean;
  emailLocked: boolean;
  dealStatus: string;
  statusOptions: { value: string; label: string }[];
  hasAccess: boolean;
  canSendEmails: boolean;
  tierContactLimit: number;
  onStatusChange: (brandId: string, brandName: string, status: string) => void;
  onSendPitch: (brand: Brand) => void;
  onUnlockEmail: (email: string, brandName: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  refetchUnlocked: () => void;
  onBrandUpdated?: () => void;
  onBrandClick?: (brand: Brand) => void;
}

const BrandCard = ({
  brand,
  canView,
  emailContacted,
  emailUnlocked,
  emailLocked,
  dealStatus,
  statusOptions,
  hasAccess,
  canSendEmails,
  tierContactLimit,
  onStatusChange,
  onSendPitch,
  onUnlockEmail,
  refetchUnlocked,
  onBrandUpdated,
  onBrandClick,
}: BrandCardProps) => {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const [limitInfo, setLimitInfo] = useState<{ type: 'unlocks' | 'emails'; limit: number }>({ type: 'unlocks', limit: 10 });

  const handleUnlock = async () => {
    const result = await onUnlockEmail(brand.decision_maker_email!, brand.name);
    if (result.success) {
      toast.success(`Unlocked ${brand.name}'s email`);
      refetchUnlocked();
    } else {
      // Check for limit-related errors to show upgrade dialog
      const errorCode = result.error || '';
      const message = result.message || '';
      if (errorCode.includes('LIMIT') || message.toLowerCase().includes('limit')) {
        // Extract limit from message if possible, default to 10 for starter
        const limitMatch = message.match(/(\d+)/);
        const limit = limitMatch ? parseInt(limitMatch[1], 10) : 10;
        setLimitInfo({ type: 'unlocks', limit });
        setShowUpgradeDialog(true);
      } else {
        toast.error(result.message || "Failed to unlock email");
      }
    }
  };


  // Contact details content - shared between mobile collapsible and desktop view
  const ContactDetails = () => (
    <div className="space-y-1">
      <div className="flex flex-col sm:flex-row sm:items-center sm:gap-1">
        <p className="text-sm font-medium text-foreground">
          {brand.decision_maker_name}
        </p>
        {brand.decision_maker_title && (
          <p className="text-xs sm:text-sm text-muted-foreground sm:before:content-['•'] sm:before:mx-1">
            {brand.decision_maker_title}
          </p>
        )}
      </div>
      {/* Email with lock/unlock/contacted status */}
      {brand.decision_maker_email && (
        <div className="flex items-start gap-2 flex-wrap">
          {emailContacted ? (
            <>
              <Check className="h-3 w-3 text-green-500 shrink-0 mt-0.5" />
              <span className="text-sm text-foreground break-all">{brand.decision_maker_email}</span>
              <span className="text-xs text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded shrink-0">Contacted</span>
            </>
          ) : emailUnlocked ? (
            <>
              <LockOpen className="h-3 w-3 text-blue-500 shrink-0 mt-0.5" />
              <span className="text-sm text-foreground break-all">{brand.decision_maker_email}</span>
            </>
          ) : (
            <>
              <Lock className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
              <span className="text-sm text-muted-foreground blur-sm select-none break-all">{brand.decision_maker_email}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs gap-1 shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnlock();
                }}
              >
                <LockOpen className="h-3 w-3" />
                Unlock
              </Button>
            </>
          )}
        </div>
      )}
      {brand.region && (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
          <Globe className="h-3 w-3" />
          {brand.region}
        </span>
      )}
    </div>
  );

  const BlurredContactDetails = () => (
    <>
      <p className="text-sm text-muted-foreground flex items-center gap-2">
        <span className="blur-sm select-none">John Smith • Marketing Director</span>
        <EyeOff className="h-3 w-3" />
      </p>
      <p className="text-sm text-muted-foreground flex items-center gap-2">
        <span className="blur-sm select-none">john.smith@company.com</span>
        <Lock className="h-3 w-3" />
      </p>
      <UpgradePrompt 
        message="Upgrade to view more contact details" 
        inline 
        feature="contacts"
        trialMessage={`Your plan: ${tierContactLimit} viewable contacts`}
      />
    </>
  );

  return (
    <Card 
      className={`p-2.5 sm:p-6 relative cursor-pointer transition-all duration-200 hover:shadow-md hover:bg-orange-50 ${!canView ? 'bg-muted/30' : ''}`}
      onClick={() => onBrandClick?.(brand)}
    >
      {/* Mobile layout */}
      <div className="sm:hidden">
        <div className="flex items-center gap-1.5">
          <BrandLogo 
            name={brand.name} 
            logoUrl={brand.logo_url} 
            website={brand.website}
            size="xs"
          />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-xs truncate">{brand.name}</h3>
            {canView && brand.decision_maker_name && (
              <p className="text-[10px] text-muted-foreground truncate">
                {brand.decision_maker_name}
              </p>
            )}
          </div>
          <Select
            value={dealStatus}
            onValueChange={(value) => onStatusChange(brand.id, brand.name, value)}
            disabled={!hasAccess}
          >
            <SelectTrigger className="w-[70px] h-6 text-[10px] px-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map(option => (
                <SelectItem key={option.value} value={option.value} className="text-xs">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Collapsible contact details on mobile */}
        {canView ? (
          <Collapsible open={isContactOpen} onOpenChange={setIsContactOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full mt-1 h-6 text-xs gap-1 text-muted-foreground py-0">
                {isContactOpen ? (
                  <>
                    <ChevronUp className="h-3 w-3" />
                    Hide
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3 w-3" />
                    Details
                  </>
                )}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-1.5 space-y-1">
              <ContactDetails />
              <Button 
                size="sm"
                className="w-full gap-2 h-7 text-xs mt-2"
                disabled={!brand.decision_maker_email || !emailUnlocked}
                onClick={(e) => {
                  e.stopPropagation();
                  onSendPitch(brand);
                }}
              >
                {emailUnlocked ? <Mail className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                Send Pitch
              </Button>
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <div className="mt-1.5 pt-1.5 border-t">
            <BlurredContactDetails />
          </div>
        )}
      </div>

      {/* Desktop layout */}
      <div className="hidden sm:block">
        <div className="flex items-center gap-4">
          <BrandLogo 
            name={brand.name} 
            logoUrl={brand.logo_url} 
            website={brand.website}
            size="md"
          />
          
          <div className="flex-1">
            <h3 className="font-semibold text-lg">{brand.name}</h3>
            {canView ? <ContactDetails /> : <BlurredContactDetails />}
          </div>

          <div className="flex items-center gap-3">
            <Select
              value={dealStatus}
              onValueChange={(value) => onStatusChange(brand.id, brand.name, value)}
              disabled={!hasAccess}
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button 
              variant="outline" 
              className="gap-2"
              disabled={!brand.decision_maker_email || !emailUnlocked}
              onClick={(e) => {
                e.stopPropagation();
                onSendPitch(brand);
              }}
            >
              {emailUnlocked ? <Mail className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              Send Pitch
            </Button>
          </div>
        </div>
      </div>

      <StarterUpgradeDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        limitType={limitInfo.type}
        limitReached={limitInfo.limit}
      />
    </Card>
  );
};

export default BrandCard;
