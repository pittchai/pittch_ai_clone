import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DollarSign, PartyPopper } from "lucide-react";

interface DealAmountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brandName: string;
  currentAmount?: number | null;
  onConfirm: (amount: number) => void;
}

const DealAmountDialog = ({
  open,
  onOpenChange,
  brandName,
  currentAmount,
  onConfirm,
}: DealAmountDialogProps) => {
  const [amount, setAmount] = useState<string>(currentAmount?.toString() || "");

  const handleConfirm = () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return;
    }
    onConfirm(numAmount);
    setAmount("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PartyPopper className="h-5 w-5 text-primary" />
            Deal Won!
          </DialogTitle>
          <DialogDescription>
            Congratulations on winning the deal with <strong>{brandName}</strong>! Enter the final deal amount below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="amount">Deal Amount</Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="amount"
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-9"
                min="0"
                step="0.01"
                autoFocus
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!amount || parseFloat(amount) <= 0}
            className="bg-gradient-primary w-full sm:w-auto"
          >
            Save Deal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DealAmountDialog;
