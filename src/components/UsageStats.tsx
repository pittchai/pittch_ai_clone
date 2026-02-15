import { Progress } from "@/components/ui/progress";
import { Zap, Unlock } from "lucide-react";

interface UsageStatsProps {
  unlocksUsed?: number;
  unlocksLimit?: number;
  aiCreditsUsed?: number;
  aiCreditsLimit?: number;
  compact?: boolean;
}

// Helper to format credits (show decimals only when needed)
const formatCredits = (value: number): string => {
  if (Number.isInteger(value)) return value.toString();
  return value.toFixed(2);
};

const UsageStats = ({ 
  unlocksUsed = 0,
  unlocksLimit = 0,
  aiCreditsUsed = 0,
  aiCreditsLimit = 0,
  compact = false 
}: UsageStatsProps) => {
  const unlocksPercent = unlocksLimit > 0 ? (unlocksUsed / unlocksLimit) * 100 : 0;
  const aiCreditsPercent = aiCreditsLimit > 0 ? (aiCreditsUsed / aiCreditsLimit) * 100 : 0;

  if (compact) {
    return (
      <div className="flex gap-4 text-sm text-muted-foreground flex-wrap">
        {unlocksLimit > 0 && (
          <div className="flex items-center gap-1.5">
            <Unlock className="h-3.5 w-3.5" />
            <span>{unlocksUsed}/{unlocksLimit} brands</span>
          </div>
        )}
        {aiCreditsLimit > 0 && (
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" />
            <span>{formatCredits(aiCreditsUsed)}/{formatCredits(aiCreditsLimit)}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 bg-card/50 rounded-lg border border-border/50">
      <h4 className="text-sm font-medium">Usage</h4>
      
      <div className="space-y-3">
        {unlocksLimit > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Unlock className="h-4 w-4 text-muted-foreground" />
                <span>Brands</span>
              </div>
              <span className="text-muted-foreground">
                {unlocksUsed} / {unlocksLimit}
              </span>
            </div>
            <Progress 
              value={unlocksPercent} 
              className={`h-2 ${unlocksPercent >= 80 && unlocksPercent < 100 ? '[&>div]:bg-amber-500' : ''} ${unlocksPercent >= 100 ? '[&>div]:bg-destructive' : ''}`}
            />
          </div>
        )}

        {aiCreditsLimit > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-muted-foreground" />
                <span>AI Credits</span>
              </div>
              <span className="text-muted-foreground">
                {formatCredits(aiCreditsUsed)} / {formatCredits(aiCreditsLimit)}
              </span>
            </div>
            <Progress 
              value={aiCreditsPercent} 
              className={`h-2 ${aiCreditsPercent >= 80 ? '[&>div]:bg-amber-500' : ''} ${aiCreditsPercent >= 100 ? '[&>div]:bg-destructive' : ''}`}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default UsageStats;