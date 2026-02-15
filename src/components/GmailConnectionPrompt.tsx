import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mail, Settings, AlertCircle } from "lucide-react";

interface GmailConnectionPromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GmailConnectionPrompt({ open, onOpenChange }: GmailConnectionPromptProps) {
  const navigate = useNavigate();

  const handleGoToSettings = () => {
    onOpenChange(false);
    navigate('/settings#gmail');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-4">
            <Mail className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">Connect Gmail to Send Emails</DialogTitle>
          <DialogDescription className="text-center pt-2">
            To send emails, you need to connect your Gmail account. This ensures emails are sent from your personal address for better deliverability.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
            <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground mb-1">Why Gmail?</p>
              <ul className="space-y-1">
                <li>• Emails come from your address, not a generic one</li>
                <li>• Better inbox placement and deliverability</li>
                <li>• Recipients can reply directly to you</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button onClick={handleGoToSettings} className="w-full gap-2">
            <Settings className="h-4 w-4" />
            Go to Settings
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-full">
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
