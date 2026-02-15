import { useState } from "react";
import { Shield, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface GmailVerificationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  connecting: boolean;
}

export function GmailVerificationModal({
  open,
  onOpenChange,
  onConfirm,
  connecting,
}: GmailVerificationModalProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
              <Shield className="h-5 w-5 text-amber-600" />
            </div>
            <DialogTitle className="text-lg">Before You Connect Gmail</DialogTitle>
          </div>
          <DialogDescription className="sr-only">
            Information about Google verification status
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Main notice */}
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
            <p className="text-sm text-amber-900">
              <strong>Google verification is currently in progress.</strong> During this review, 
              Google displays a standard "This app isn't verified" notice for all new apps. 
              Your data is not stored or read beyond what's required to send emails on your behalf.
            </p>
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-amber-700 hover:text-amber-900 underline mt-2"
            >
              Read our Privacy Policy
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          {/* Collapsible FAQ */}
          <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="flex w-full items-center justify-between p-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <span>Why am I seeing this?</span>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 px-2 pb-2">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground flex-shrink-0" />
                  <span>Verification is required for all new Gmail integrations</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground flex-shrink-0" />
                  <span>Approval can take several weeks</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground flex-shrink-0" />
                  <span>This is Google's standard warning, not an issue with Pittch</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground flex-shrink-0" />
                  <span>The app uses secure OAuth with limited scopes (gmail.send, gmail.readonly)</span>
                </li>
              </ul>
            </CollapsibleContent>
          </Collapsible>

          {/* How to proceed */}
          <div className="rounded-lg bg-muted/50 p-4">
            <p className="text-sm font-medium mb-2">How to proceed:</p>
            <p className="text-sm text-muted-foreground">
              When you see Google's warning, click <strong>"Advanced"</strong> → <strong>"Go to Pittch (unsafe)"</strong> to continue.
            </p>
            <p className="text-xs text-muted-foreground mt-2 italic">
              Despite the wording, this is Google's standard process for apps awaiting verification.
            </p>
          </div>
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={connecting}
          >
            Cancel
          </Button>
          <Button
            onClick={() => {
              onConfirm();
            }}
            disabled={connecting}
            className="gap-2"
          >
            {connecting ? (
              <>Connecting...</>
            ) : (
              <>
                Continue to Connect Gmail
                <ExternalLink className="h-4 w-4" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
