import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Circle, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { cn } from "@/lib/utils";

interface ChecklistItem {
  id: keyof OnboardingChecklistData;
  label: string;
  path: string;
}

interface OnboardingChecklistData {
  browse_brands: boolean;
  create_campaign: boolean;
  create_portfolio: boolean;
  try_ai_tool: boolean;
}

const checklistItems: ChecklistItem[] = [
  { id: "browse_brands", label: "Browse brands", path: "/brands" },
  { id: "create_campaign", label: "Create your first campaign", path: "/campaigns/create" },
  { id: "create_portfolio", label: "Create your free portfolio", path: "/portfolio/edit" },
  { id: "try_ai_tool", label: "Try an AI tool", path: "/millie" },
];

const defaultChecklist: OnboardingChecklistData = {
  browse_brands: false,
  create_campaign: false,
  create_portfolio: false,
  try_ai_tool: false,
};

export function OnboardingChecklist({ collapsed = false }: { collapsed?: boolean }) {
  const navigate = useNavigate();
  const { isFreeUser, loading: subLoading } = useSubscription();
  const [checklist, setChecklist] = useState<OnboardingChecklistData>(defaultChecklist);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchChecklist = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_checklist")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.onboarding_checklist) {
        setChecklist(profile.onboarding_checklist as unknown as OnboardingChecklistData);
      }
      setLoading(false);
    };

    fetchChecklist();
  }, []);

  // Don't show for paid users or while loading
  if (subLoading || loading || !isFreeUser) return null;

  const completedCount = Object.values(checklist).filter(Boolean).length;
  const allComplete = completedCount === checklistItems.length;

  // Hide when all complete
  if (allComplete) return null;

  // Collapsed view for sidebar
  if (collapsed) {
    return (
      <div 
        className="mt-4 p-2 rounded-lg bg-muted/50 border border-border cursor-pointer hover:bg-muted transition-colors"
        onClick={() => navigate('/brands')}
        title={`${completedCount}/${checklistItems.length} complete`}
      >
        <div className="flex items-center justify-center">
          <div className="relative h-6 w-6">
            <Circle className="h-6 w-6 text-muted-foreground" />
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">
              {completedCount}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-foreground">Getting Started</h4>
        <span className="text-xs text-muted-foreground">{completedCount}/{checklistItems.length}</span>
      </div>
      
      <div className="space-y-2">
        {checklistItems.map((item) => {
          const isComplete = checklist[item.id];
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.path)}
              className={cn(
                "w-full flex items-center gap-2 p-2 rounded-md text-left transition-colors text-sm",
                isComplete 
                  ? "text-muted-foreground" 
                  : "text-foreground hover:bg-background"
              )}
            >
              {isComplete ? (
                <Check className="h-4 w-4 text-primary flex-shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              )}
              <span className={cn(isComplete && "line-through")}>{item.label}</span>
              {!isComplete && <ChevronRight className="h-3 w-3 ml-auto text-muted-foreground" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Utility function to mark a checklist item as complete
export async function markChecklistComplete(itemId: keyof OnboardingChecklistData): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_checklist")
      .eq("id", user.id)
      .maybeSingle();

    const currentChecklist = (profile?.onboarding_checklist as unknown as OnboardingChecklistData) || defaultChecklist;
    
    // Only update if not already complete
    if (!currentChecklist[itemId]) {
      const updatedChecklist = { ...currentChecklist, [itemId]: true };
      await supabase
        .from("profiles")
        .update({ onboarding_checklist: updatedChecklist })
        .eq("id", user.id);
    }
  } catch (e) {
    console.warn("Failed to mark checklist item complete:", e);
  }
}
