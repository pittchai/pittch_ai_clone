import { useNavigate } from "react-router-dom";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { upgradeModalContent, UpgradeTrigger } from "./upgradeModalContent";

interface UpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: UpgradeTrigger;
  onUpgradeClick?: () => void;
}

export default function UpgradeModal({ open, onOpenChange, trigger, onUpgradeClick }: UpgradeModalProps) {
  const navigate = useNavigate();
  const content = upgradeModalContent[trigger];

  const handleUpgrade = () => {
    onUpgradeClick?.();
    onOpenChange(false);
    navigate('/subscribe');
  };

  // Prevent closing on outside click by wrapping onOpenChange
  const handleOpenChange = (newOpen: boolean) => {
    // Only allow closing via explicit close button, not backdrop click
    // The ResponsiveDialog will pass false when backdrop is clicked
    // We only want to close when the X button or CTA is clicked
    if (!newOpen) {
      // This is called when trying to close - we allow it since close button triggers this
      onOpenChange(newOpen);
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={handleOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-md [&>button]:hidden">
        {/* Explicit close button */}
        <button
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle className="text-xl font-bold pr-8">
            {content.title}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="text-muted-foreground pt-2">
            {content.body}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        {/* Discount Banner */}
        <div className="bg-[#FC4C03]/10 rounded-lg p-3 mb-2 text-center">
          <span className="text-sm">
            🎉 <span className="font-semibold text-[#FC4C03]">20% off</span>{" "}
            your first month with code{" "}
            <span className="font-mono font-bold text-[#FC4C03]">BRANDDEALS</span>
          </span>
        </div>

        <div className="py-4">
          <p className="text-sm font-medium text-foreground mb-3">Upgrade to:</p>
          <ul className="space-y-3">
            {content.bullets.map((bullet, index) => (
              <li key={index} className="flex items-start gap-3">
                <div className="mt-0.5 h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Check className="h-3 w-3 text-primary" />
                </div>
                <span className="text-sm text-foreground">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>

        <ResponsiveDialogFooter className="flex flex-col gap-3">
          <Button 
            onClick={handleUpgrade} 
            className="w-full bg-[#FC4C03] hover:bg-[#E04503]"
            size="lg"
          >
            {content.cta}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            {content.reassurance}
          </p>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
