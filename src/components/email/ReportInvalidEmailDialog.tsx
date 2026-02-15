import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertCircle, Loader2 } from "lucide-react";

interface ReportInvalidEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  emailSequenceId: string;
  email: string;
  brandName: string;
  onSuccess?: () => void;
}

export const ReportInvalidEmailDialog = ({
  open,
  onOpenChange,
  emailSequenceId,
  email,
  brandName,
  onSuccess,
}: ReportInvalidEmailDialogProps) => {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-refund-request", {
        body: {
          email,
          brandName,
          emailSequenceId,
          reason: reason || null,
        },
      });

      if (error) {
        throw new Error(error.message || "Failed to submit refund request");
      }

      if (data?.error) {
        if (data.error.includes("already reported")) {
          toast.error("You've already reported this email for a refund");
        } else {
          throw new Error(data.error);
        }
        return;
      }

      toast.success("Refund request submitted! We'll review it shortly.");
      onOpenChange(false);
      setReason("");
      onSuccess?.();
    } catch (error: any) {
      console.error("Error submitting refund request:", error);
      toast.error(error.message || "Failed to submit refund request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            Report Invalid Email
          </DialogTitle>
          <DialogDescription>
            Request a credit refund for this bounced email address.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-muted-foreground">Email Address</Label>
            <div className="text-sm font-medium bg-muted p-3 rounded-md break-all">
              {email}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-muted-foreground">Brand</Label>
            <div className="text-sm font-medium bg-muted p-3 rounded-md">
              {brandName}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Additional Notes (Optional)</Label>
            <Textarea
              id="reason"
              placeholder="Any additional details about why this email is invalid..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Our team will review your request and restore your unlock credit if approved.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Request"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
