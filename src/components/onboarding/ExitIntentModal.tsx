import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ExitIntentModalProps {
  open: boolean;
  onClose: () => void;
  onContinue: () => void;
}

export const ExitIntentModal = ({ open, onClose, onContinue }: ExitIntentModalProps) => {
  return (
    <AlertDialog open={open} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl">
            You're one step away from your UGC setup
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            Don't lose your personalized setup. Complete the process now to unlock your UGC deal engine.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel
            onClick={onClose}
            className="sm:order-1"
          >
            Leave anyway
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onContinue}
            className="bg-primary hover:bg-primary/90 sm:order-2"
          >
            Finish setup
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
