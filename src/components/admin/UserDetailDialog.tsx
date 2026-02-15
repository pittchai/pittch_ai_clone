import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Briefcase, Target, MessageSquare, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";

interface AppUser {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  plan: string;
  status: string;
  access_status: string;
  is_trial: boolean;
  trial_ends_at: string | null;
  ai_credits_used: number;
  ai_credits_limit: number;
  emails_used: number;
  emails_limit: number;
  contacts_used: number;
  contacts_limit: number;
  unlocks_used: number;
  unlocks_limit: number;
  stripe_customer_id: string | null;
  // Onboarding fields
  gender: string | null;
  creator_type: string | null;
  categories: string[] | null;
  follower_count: string | null;
  ugc_experience_level: string | null;
  ugc_revenue_goal: string | null;
  ugc_blocker: string | null;
  ugc_pitch_method: string | null;
  onboarding_completed: boolean | null;
  onboarding_step: number | null;
}

interface UserDetailDialogProps {
  user: AppUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Human-readable labels for database values
const EXPERIENCE_LABELS: Record<string, string> = {
  never_landed: "Never landed a paid deal",
  "1_to_3_deals": "Landed 1-3 deals",
  inconsistent: "Lands deals inconsistently",
  main_income: "UGC is main income",
};

const REVENUE_GOAL_LABELS: Record<string, string> = {
  "500_1000": "$500-$1,000", // legacy
  "1000_3000": "$1,000-$3,000",
  "3000_10000": "$3,000-$10,000",
  "10000_20000": "$10,000-$20,000",
  "10000_plus": "$10,000+", // legacy
  "20000_plus": "$20,000+",
};

const BLOCKER_LABELS: Record<string, string> = {
  dont_know_brands: "Doesn't know which brands to contact",
  hate_emails: "Hates writing pitch emails",
  no_replies: "Doesn't get replies",
  pricing: "Doesn't know how much to charge",
  no_tracking: "Doesn't track outreach",
};

const PITCH_METHOD_LABELS: Record<string, string> = {
  cold_email: "Cold email manually",
  instagram_dms: "Instagram DMs",
  creator_platforms: "Creator platforms",
  dont_pitch: "Doesn't pitch yet",
};

const CREATOR_TYPE_LABELS: Record<string, string> = {
  lifestyle_influencer: "Lifestyle Influencer",
  ugc_creator: "UGC Creator",
  content_creator: "Content Creator",
  both: "Both (Influencer & UGC)",
};

export function UserDetailDialog({ user, open, onOpenChange }: UserDetailDialogProps) {
  if (!user) return null;

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "N/A";
    try {
      return format(new Date(dateStr), "MMM d, yyyy");
    } catch {
      return "N/A";
    }
  };

  const getLabel = (value: string | null, labels: Record<string, string>) => {
    if (!value) return "Not specified";
    return labels[value] || value.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            User Details
          </DialogTitle>
          <DialogDescription>
            Complete profile and onboarding information
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Basic Info Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <User className="h-4 w-4" />
              Basic Info
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Name</p>
                <p className="font-medium">{user.full_name || "Not provided"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Email</p>
                <p className="font-medium break-all">{user.email}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Gender</p>
                <p className="font-medium capitalize">{user.gender || "Not specified"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Created</p>
                <p className="font-medium">{formatDate(user.created_at)}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Creator Profile Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Creator Profile
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Creator Type</p>
                <p className="font-medium">{getLabel(user.creator_type, CREATOR_TYPE_LABELS)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Follower Count</p>
                <p className="font-medium">{user.follower_count || "Not specified"}</p>
              </div>
              <div className="col-span-2">
                <p className="text-muted-foreground">Niches/Categories</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {user.categories && user.categories.length > 0 ? (
                    user.categories.map((cat, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {cat}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">Not specified</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* UGC Journey Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <Target className="h-4 w-4" />
              UGC Journey
            </h3>
            <div className="space-y-2 text-sm">
              <div>
                <p className="text-muted-foreground">Experience Level</p>
                <p className="font-medium">{getLabel(user.ugc_experience_level, EXPERIENCE_LABELS)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">90-Day Revenue Goal</p>
                <p className="font-medium">{getLabel(user.ugc_revenue_goal, REVENUE_GOAL_LABELS)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Biggest Blocker</p>
                <p className="font-medium">{getLabel(user.ugc_blocker, BLOCKER_LABELS)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Current Pitch Method</p>
                <p className="font-medium">{getLabel(user.ugc_pitch_method, PITCH_METHOD_LABELS)}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Onboarding Status Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Onboarding Status
            </h3>
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                {user.onboarding_completed ? (
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : (
                  <XCircle className="h-5 w-5 text-orange-500" />
                )}
                <span className="font-medium">
                  {user.onboarding_completed ? "Completed" : `Step ${user.onboarding_step || 0} of 5`}
                </span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Subscription Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Subscription
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground">Plan</p>
                <Badge
                  variant={user.plan === "pro" ? "default" : user.plan === "growth" ? "secondary" : "outline"}
                  className="mt-1"
                >
                  {user.plan}
                </Badge>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <Badge
                  variant={user.access_status === "active" ? "default" : "secondary"}
                  className="mt-1"
                >
                  {user.access_status}
                </Badge>
              </div>
              <div>
                <p className="text-muted-foreground">AI Credits</p>
                <p className="font-medium">{user.ai_credits_used} / {user.ai_credits_limit}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Emails Sent</p>
                <p className="font-medium">{user.emails_used} / {user.emails_limit}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Contacts Found</p>
                <p className="font-medium">{user.contacts_used} / {user.contacts_limit}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Emails Unlocked</p>
                <p className="font-medium">{user.unlocks_used} / {user.unlocks_limit}</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
