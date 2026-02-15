import { useState, useRef, useEffect } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
} from "@/components/ui/responsive-dialog";
import { SignaturePreview } from "@/components/settings/SignaturePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Mail,
  Send,
  Loader2,
  Wand2,
  User,
  Building2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Target,
  Zap,
  Search,
  Award,
  BookOpen,
  Eye,
  EyeOff,
  BarChart3,
  Clock,
  Lock,
  Check,
  Link,
  ExternalLink,
} from "lucide-react";
import { useSubscriptionContext } from "@/contexts/SubscriptionContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useActionGate } from "@/hooks/useActionGate";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { showAICreditError, showRateLimitError } from "@/hooks/useAICreditsError";
import EmailSequenceBuilder, { EmailSequenceStep } from "@/components/campaign/EmailSequenceBuilder";
import DirectPitchPreviewConfirmation from "./DirectPitchPreviewConfirmation";
import { cn } from "@/lib/utils";
import UpgradeModal from "@/components/upgrade/UpgradeModal";

const EMAIL_TEMPLATES = [
  {
    id: "initial-outreach",
    name: "Initial Outreach",
    description: "Professional first contact focusing on establishing connection",
    icon: Target,
    style: "Professional and warm introduction focusing on establishing connection",
  },
  {
    id: "value-first",
    name: "Value-First",
    description: "Lead with specific value and ideas for the brand",
    icon: Zap,
    style: "Lead with specific value and ideas for the brand before any ask",
  },
  {
    id: "problem-solution",
    name: "Problem-Solution",
    description: "Identify a brand pain point and position as the solution",
    icon: Search,
    style: "Identify a brand pain point and position your content as the solution",
  },
  {
    id: "social-proof",
    name: "Social Proof",
    description: "Highlight past collaborations and results",
    icon: Award,
    style: "Highlight past brand collaborations, results, and testimonials",
  },
  {
    id: "educational",
    name: "Educational",
    description: "Share industry insights before introducing yourself",
    icon: BookOpen,
    style: "Share industry insights or trends before introducing yourself",
  },
];

interface EngagementMetrics {
  totalViews: number;
  avgEngagement: number;
  brandsWorkedWith: number;
  contentPieces: number;
}

interface FullProfile {
  id: string;
  full_name?: string | null;
  email?: string | null;
  job_title?: string | null;
  company?: string | null;
  phone?: string | null;
  website?: string | null;
  social_instagram?: string | null;
  social_tiktok?: string | null;
  social_youtube?: string | null;
  social_facebook?: string | null;
  social_linkedin?: string | null;
  social_twitter?: string | null;
  signature_image_url?: string | null;
  signature_email?: string | null;
  total_views?: number | null;
  avg_engagement_rate?: number;
  brands_worked_with?: number;
  content_pieces?: number;
  categories?: string[] | null;
}

interface Portfolio {
  id: string;
  slug: string;
  is_published: boolean;
}

interface DirectPitchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brandId: string;
  brandName: string;
  recipientEmail: string;
  recipientName?: string | null;
  recipientTitle?: string | null;
  brandCategory?: string | null;
  onSuccess?: () => void;
}

const DirectPitchDialog = ({
  open,
  onOpenChange,
  brandId,
  brandName,
  recipientEmail,
  recipientName,
  recipientTitle,
  brandCategory,
  onSuccess,
}: DirectPitchDialogProps) => {
  const { remaining, limits } = useSubscriptionContext();
  const { canUseEmailSequences, isFreeUser } = useSubscription();
  
  // Action gating for free users
  const { checkAndGate, showUpgradeModal, blockedAction, setShowUpgradeModal } = useActionGate();

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [profile, setProfile] = useState<FullProfile | null>(null);
  const [showSendConfirmation, setShowSendConfirmation] = useState(false);

  // Template state
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>("initial-outreach");
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // Engagement metrics state
  const [includeMetrics, setIncludeMetrics] = useState(false);
  const [engagementMetrics, setEngagementMetrics] = useState<EngagementMetrics>({
    totalViews: 0,
    avgEngagement: 0,
    brandsWorkedWith: 0,
    contentPieces: 0,
  });

  // Preview state
  const [showPreview, setShowPreview] = useState(false);

  // Follow-up sequences state
  const [sequences, setSequences] = useState<EmailSequenceStep[]>([]);

  // Portfolio state
  const [includePortfolio, setIncludePortfolio] = useState(false);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);

  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Fetch full user profile and portfolio on mount
  useEffect(() => {
    const fetchProfileAndPortfolio = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        // Fetch profile
        const { data: profileData } = await supabase
          .from("profiles")
          .select(
            `id, full_name, email, job_title, company, phone, website, 
             social_instagram, social_tiktok, social_youtube, social_facebook, 
             social_linkedin, social_twitter, signature_image_url, signature_email,
             total_views, avg_engagement_rate, brands_worked_with, content_pieces, categories`
          )
          .eq("id", user.id)
          .single();
        if (profileData) {
          setProfile(profileData as FullProfile);
          setEngagementMetrics({
            totalViews: profileData.total_views || 0,
            avgEngagement: profileData.avg_engagement_rate || 0,
            brandsWorkedWith: profileData.brands_worked_with || 0,
            contentPieces: profileData.content_pieces || 0,
          });
        }

        // Fetch portfolio
        const { data: portfolioData } = await supabase
          .from("creator_portfolios")
          .select("id, slug, is_published")
          .eq("user_id", user.id)
          .single();
        if (portfolioData) {
          setPortfolio(portfolioData as Portfolio);
        }
      }
    };
    if (open) {
      fetchProfileAndPortfolio();
    }
  }, [open]);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setSubject("");
      setBody("");
      setSequences([]);
      setShowPreview(false);
      setIncludeMetrics(false);
      setIncludePortfolio(false);
      setSelectedTemplate("initial-outreach");
    }
  }, [open]);

  const handleGenerateWithAI = async () => {
    // Check AI credits for free users
    if (!checkAndGate('ai_credits')) {
      return;
    }
    
    if (!profile?.full_name) {
      toast.error("Please complete your profile with your name first");
      return;
    }

    const template = EMAIL_TEMPLATES.find((t) => t.id === selectedTemplate);

    setIsGenerating(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke("generate-email-template", {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {
          profile,
          brandName,
          categories: profile?.categories || ["UGC"],
          contentTypes: ["Video", "Photo"],
          pricing: {},
          dealRange: { min: 100, max: 500 },
          templateStyle: template
            ? {
                id: template.id,
                name: template.name,
                style: template.style,
              }
            : null,
          engagementMetrics: includeMetrics ? engagementMetrics : null,
          portfolioUrl: includePortfolio && hasPublishedPortfolio ? portfolioUrl : null,
        },
      });

      if (error) throw error;

      if (data?.subject) setSubject(data.subject);
      if (data?.body) setBody(data.body.replace(/<[^>]*>/g, "")); // Strip HTML for textarea

      toast.success("AI generated your pitch!");
    } catch (err: unknown) {
      console.error("Error generating pitch:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to generate pitch";
      if (errorMessage.toLowerCase().includes("credit") || errorMessage.toLowerCase().includes("exhausted")) {
        showAICreditError();
      } else if (errorMessage.toLowerCase().includes("rate limit")) {
        showRateLimitError();
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendButtonClick = () => {
    // Gate this action for free users
    if (!checkAndGate('send_pitch', { brandId, recipientEmail })) {
      return;
    }
    
    if (!subject.trim() || !body.trim()) {
      toast.error("Please enter a subject and message");
      return;
    }

    if ((remaining?.emailsDaily ?? 0) <= 0) {
      toast.error("You've reached your daily email limit. Try again tomorrow!");
      return;
    }

    // Show confirmation dialog with full preview
    setShowSendConfirmation(true);
  };

  const handleConfirmSend = async () => {
    setShowSendConfirmation(false);

    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-direct-pitch", {
        body: {
          toEmail: recipientEmail,
          toName: recipientName,
          brandId,
          brandName,
          brandCategory,
          subject: subject.trim(),
          body: body.trim().replace(/\n/g, "<br>"),
          sequences: canUseEmailSequences && sequences.length > 0 ? sequences : undefined,
          portfolioUrl: includePortfolio && hasPublishedPortfolio && portfolioUrl ? portfolioUrl : undefined,
        },
      });

      if (error) throw error;

      if (data?.error) {
        if (data.code === "GMAIL_REQUIRED") {
          toast.error("Please connect your Gmail account in Settings first");
        } else if (data.code === "DAILY_LIMIT_REACHED") {
          toast.error(data.message || "Daily email limit reached");
        } else {
          toast.error(data.error);
        }
        return;
      }

      toast.success(`Email sent to ${recipientName || recipientEmail}!`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err: unknown) {
      console.error("Error sending pitch:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to send email";
      toast.error(errorMessage);
    } finally {
      setIsSending(false);
    }
  };

  // Get preview content with merge tags replaced
  const getPreviewContent = (content: string) => {
    let preview = content
      .replace(/\{\{brand_name\}\}/g, brandName)
      .replace(/\{\{decision_maker\}\}/g, recipientName ? recipientName.split(" ")[0] : "there")
      .replace(/\{\{decision_maker_title\}\}/g, recipientTitle || "")
      .replace(/\{\{your_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{creator_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{category\}\}/g, brandCategory || profile?.categories?.[0] || "content creation");

    if (includeMetrics) {
      preview = preview
        .replace(/\{\{total_views\}\}/g, engagementMetrics.totalViews.toLocaleString())
        .replace(/\{\{avg_engagement\}\}/g, `${engagementMetrics.avgEngagement}%`)
        .replace(/\{\{brands_worked_with\}\}/g, engagementMetrics.brandsWorkedWith.toString())
        .replace(/\{\{content_pieces\}\}/g, engagementMetrics.contentPieces.toString());
    }

    // Normalize spacing: replace 3+ consecutive newlines with exactly 2 (one blank line)
    preview = preview.replace(/\n{3,}/g, '\n\n');

    return preview;
  };

  const hasMetrics =
    engagementMetrics.totalViews > 0 ||
    engagementMetrics.avgEngagement > 0 ||
    engagementMetrics.brandsWorkedWith > 0 ||
    engagementMetrics.contentPieces > 0;

  const hasPublishedPortfolio = portfolio?.is_published ?? false;
  const portfolioUrl = portfolio?.slug 
    ? `https://pittch.ai/portfolio/${portfolio.slug}` 
    : null;

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-2xl max-h-[90vh] md:max-h-[85vh] overflow-hidden flex flex-col">
        <ResponsiveDialogHeader className="shrink-0 px-4 pt-4 pb-2 md:px-6 md:pt-6">
          <ResponsiveDialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Send Direct Pitch
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Send a personalized email directly to {brandName}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <ScrollArea className="flex-1 overflow-auto">
          <div className="space-y-5 px-4 pb-4 md:px-6 md:pb-6">
            {/* Recipient Info */}
            <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{recipientName || "Decision Maker"}</p>
                {recipientTitle && <p className="text-xs text-muted-foreground truncate">{recipientTitle}</p>}
                <p className="text-xs text-muted-foreground truncate">{recipientEmail}</p>
              </div>
              <Badge variant="outline" className="gap-1 shrink-0">
                <Building2 className="h-3 w-3" />
                <span className="max-w-[80px] truncate">{brandName}</span>
              </Badge>
            </div>

            <Separator />

            {/* Email Templates - Collapsible */}
            <Collapsible open={templatesOpen} onOpenChange={setTemplatesOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="w-full justify-between p-0 h-auto hover:bg-transparent">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    <span className="font-medium text-sm">Email Template</span>
                    {selectedTemplate && (
                      <Badge variant="secondary" className="text-xs">
                        {EMAIL_TEMPLATES.find((t) => t.id === selectedTemplate)?.name}
                      </Badge>
                    )}
                  </div>
                  <ChevronDown
                    className={cn("h-4 w-4 text-muted-foreground transition-transform", templatesOpen && "rotate-180")}
                  />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EMAIL_TEMPLATES.map((template) => {
                    const Icon = template.icon;
                    const isSelected = selectedTemplate === template.id;
                    return (
                      <Card
                        key={template.id}
                        className={cn(
                          "p-3 cursor-pointer transition-all hover:shadow-md",
                          isSelected ? "ring-2 ring-primary bg-primary/5" : "hover:bg-muted/50"
                        )}
                        onClick={() => setSelectedTemplate(template.id)}
                      >
                        <div className="flex items-start gap-2">
                          <div
                            className={cn(
                              "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                              isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm">{template.name}</p>
                              {isSelected && <Check className="h-3 w-3 text-primary" />}
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">{template.description}</p>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </CollapsibleContent>
            </Collapsible>

            <Separator />

            {/* Controls Row: Preview Toggle & Metrics Toggle */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2">
                <Switch id="preview-mode" checked={showPreview} onCheckedChange={setShowPreview} />
                <Label htmlFor="preview-mode" className="text-sm flex items-center gap-1.5 cursor-pointer">
                  {showPreview ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  <span className="hidden xs:inline">Preview</span>
                </Label>
              </div>

              {hasMetrics && (
                <div className="flex items-center gap-2">
                  <Switch id="include-metrics" checked={includeMetrics} onCheckedChange={setIncludeMetrics} />
                  <Label htmlFor="include-metrics" className="text-sm flex items-center gap-1.5 cursor-pointer">
                    <BarChart3 className="h-4 w-4" />
                    <span className="hidden sm:inline">Include</span> Metrics
                  </Label>
                </div>
              )}

              {/* Portfolio Toggle */}
              <div className="flex items-center gap-2">
                <Switch 
                  id="include-portfolio" 
                  checked={includePortfolio} 
                  onCheckedChange={setIncludePortfolio}
                  disabled={!hasPublishedPortfolio}
                />
                <Label 
                  htmlFor="include-portfolio" 
                  className={cn(
                    "text-sm flex items-center gap-1.5 cursor-pointer",
                    !hasPublishedPortfolio && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <Link className="h-4 w-4" />
                  <span className="hidden sm:inline">Include</span> Portfolio
                </Label>
              </div>
            </div>

            {/* Portfolio Status Info */}
            {includePortfolio && hasPublishedPortfolio && portfolioUrl && (
              <Card className="p-3 bg-muted/50">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    <span className="text-xs text-muted-foreground truncate">
                      Portfolio link will be auto-included
                    </span>
                  </div>
                  <a 
                    href={portfolioUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline flex items-center gap-1 shrink-0"
                  >
                    Preview <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </Card>
            )}

            {!hasPublishedPortfolio && (
              <Card className="p-3 bg-muted/50 border-muted">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium">No published portfolio.</span>{" "}
                    <a href="/portfolio/edit" className="text-primary underline hover:no-underline">
                      Create one
                    </a>{" "}
                    to include it in your pitch.
                  </div>
                </div>
              </Card>
            )}

            {/* Metrics Preview */}
            {includeMetrics && hasMetrics && (
              <Card className="p-3 bg-muted/50">
                <p className="text-xs font-medium text-muted-foreground mb-2">Your metrics will be included:</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Views:</span>{" "}
                    <span className="font-medium">{engagementMetrics.totalViews.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Engagement:</span>{" "}
                    <span className="font-medium">{engagementMetrics.avgEngagement}%</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Brands:</span>{" "}
                    <span className="font-medium">{engagementMetrics.brandsWorkedWith}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Content:</span>{" "}
                    <span className="font-medium">{engagementMetrics.contentPieces}</span>
                  </div>
                </div>
              </Card>
            )}

            {/* Subject */}
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              {showPreview ? (
                <div className="p-3 bg-muted rounded-md text-sm min-h-[40px]">
                  {getPreviewContent(subject) || <span className="text-muted-foreground">No subject</span>}
                </div>
              ) : (
                <Input
                  id="subject"
                  placeholder="Enter email subject..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={isSending}
                />
              )}
            </div>

            {/* Body */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="body">Message</Label>
                {!showPreview && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleGenerateWithAI}
                    disabled={isGenerating || isSending}
                    className="gap-2 text-primary h-8"
                  >
                    {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                    Generate with AI
                  </Button>
                )}
              </div>
              {showPreview ? (
                <div className="p-3 bg-muted rounded-md text-sm min-h-[200px] whitespace-pre-wrap">
                  {getPreviewContent(body) || <span className="text-muted-foreground">No message content</span>}
                </div>
              ) : (
                <Textarea
                  id="body"
                  ref={bodyRef}
                  placeholder="Write your pitch message..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  disabled={isSending}
                  className="min-h-[180px] resize-none"
                />
              )}
            </div>

            {/* Signature Preview */}
            {showPreview && profile && (
              <div className="space-y-2">
                <Separator />
                <SignaturePreview
                  imageUrl={profile.signature_image_url}
                  fullName={profile.full_name ?? undefined}
                  jobTitle={profile.job_title ?? undefined}
                  company={profile.company ?? undefined}
                  phone={profile.phone ?? undefined}
                  email={profile.signature_email || profile.email || undefined}
                  website={profile.website ?? undefined}
                  instagram={profile.social_instagram ?? undefined}
                  tiktok={profile.social_tiktok ?? undefined}
                  youtube={profile.social_youtube ?? undefined}
                  facebook={profile.social_facebook ?? undefined}
                  linkedin={profile.social_linkedin ?? undefined}
                  twitter={profile.social_twitter ?? undefined}
                  hideLabel
                />
              </div>
            )}

            <Separator />

            {/* Follow-up Sequences */}
            <div className="space-y-3">
              {canUseEmailSequences ? (
                <EmailSequenceBuilder
                  sequences={sequences}
                  onSequencesChange={setSequences}
                  maxSteps={3}
                  profile={profile}
                  initialSubject={subject}
                />
              ) : (
                <div className="p-4 border border-dashed rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">Follow-up Sequence</span>
                    <Badge variant="secondary" className="text-xs gap-1">
                      <Lock className="h-3 w-3" />
                      Pro
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Upgrade to Pro to schedule automatic follow-up emails and increase your response rate.
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 pt-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSending} className="w-full sm:flex-1">
                Cancel
              </Button>
              <Button
                onClick={handleSendButtonClick}
                disabled={isSending || !subject.trim() || !body.trim() || (remaining?.emailsDaily ?? 0) <= 0}
                className="w-full sm:flex-1 gap-2"
              >
                {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send Pitch
              </Button>
            </div>
          </div>
        </ScrollArea>
        
        {/* Free user upgrade modal */}
        {blockedAction && (
          <UpgradeModal
            open={showUpgradeModal}
            onOpenChange={setShowUpgradeModal}
            trigger={blockedAction}
          />
        )}
      </ResponsiveDialogContent>

      {/* Enhanced Email Preview Confirmation */}
      <DirectPitchPreviewConfirmation
        open={showSendConfirmation}
        onOpenChange={setShowSendConfirmation}
        onConfirm={handleConfirmSend}
        sending={isSending}
        brandName={brandName}
        recipientEmail={recipientEmail}
        recipientName={recipientName}
        recipientTitle={recipientTitle}
        subject={subject}
        body={body}
        profile={profile}
        sequences={sequences}
        includeMetrics={includeMetrics}
        engagementMetrics={engagementMetrics}
        includePortfolio={includePortfolio}
        portfolioUrl={portfolioUrl}
        brandCategory={brandCategory}
      />
    </ResponsiveDialog>
  );
};

export default DirectPitchDialog;
