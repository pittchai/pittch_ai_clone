import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SaveStatusIndicatorProps {
  status: "idle" | "saving" | "saved";
  className?: string;
}

export const SaveStatusIndicator = ({ status, className }: SaveStatusIndicatorProps) => {
  if (status === "idle") return null;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-xs transition-opacity duration-300",
        status === "saving" ? "text-muted-foreground" : "text-emerald-600 dark:text-emerald-500",
        className
      )}
    >
      {status === "saving" ? (
        <>
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Saving...</span>
        </>
      ) : (
        <>
          <Check className="h-3 w-3" />
          <span>Saved</span>
        </>
      )}
    </div>
  );
};
