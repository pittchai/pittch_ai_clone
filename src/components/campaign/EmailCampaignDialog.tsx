import { useState, useRef, useEffect } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/ui/responsive-dialog";
import { SignaturePreview } from "@/components/settings/SignaturePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { showAICreditError, showRateLimitError } from "@/hooks/useAICreditsError";
import {
  Wand2,
  Send,
  Tag,
  Loader2,
  Lock,
  Mail,
  AlertCircle,
  BarChart3,
  Target,
  Zap,
  Search,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  AlertTriangle,
  Unlock,
  Eye,
  RefreshCw,
  UserCircle,
  Link2,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import EmailSequenceBuilder, { EmailSequenceStep } from "./EmailSequenceBuilder";
import EmailPreviewConfirmation from "./EmailPreviewConfirmation";
import { useSubscription } from "@/hooks/useSubscription";
import { useGmailConnection } from "@/hooks/useGmailConnection";
import { GmailConnectionPrompt } from "@/components/GmailConnectionPrompt";
import { useUnlockedEmails } from "@/hooks/useUnlockedEmails";
import UnlockEmailsDialog from "./UnlockEmailsDialog";
import { cn } from "@/lib/utils";

const EMAIL_TEMPLATES = [
  {
    id: "initial-outreach",
    name: "Initial Outreach",
    description: "A professional first contact sequence with follow-up",
    icon: Target,
    style: "Professional and warm introduction focusing on establishing connection",
  },
  {
    id: "value-first",
    name: "Value-First Approach",
    description: "Focuses on delivering immediate value before asking for anything",
    icon: Zap,
    style: "Lead with specific value and ideas for the brand before any ask",
  },
  {
    id: "problem-solution",
    name: "Problem-Solution",
    description: "Identifies a specific problem and offers a solution",
    icon: Search,
    style: "Identify a brand pain point and position your content as the solution",
  },
  {
    id: "social-proof",
    name: "Social Proof",
    description: "Leverages existing success stories and testimonials",
    icon: Award,
    style: "Highlight past brand collaborations, results, and testimonials",
  },
  {
    id: "educational",
    name: "Educational Approach",
    description: "Provides valuable insights and education before pitching",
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

interface PersonalizedContent {
  subject: string;
  body: string;
  brandName?: string;
  brandId?: string;
  campaignId?: string;
}

interface EmailCampaignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: any;
  brands: any[];
  profile: any;
  onSuccess: () => void;
}

// Daily email sending limit (Google API limit)
const DAILY_EMAIL_LIMIT = 100;

const EmailCampaignDialog = ({
  open,
  onOpenChange,
  campaign,
  brands,
  profile,
  onSuccess,
}: EmailCampaignDialogProps) => {
  const [subject, setSubject] = useState(campaign?.email_subject || "");
  const [body, setBody] = useState(campaign?.email_body || "");
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMergeTags, setShowMergeTags] = useState(false);
  const [sequences, setSequences] = useState<EmailSequenceStep[]>([]);
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const { canUseEmailSequences, refetch, isTrial } = useSubscription();
  const { isConnected: isGmailConnected, connectedEmail, loading: gmailLoading } = useGmailConnection();
  const [showGmailPrompt, setShowGmailPrompt] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [sendingProgress, setSendingProgress] = useState<{
    sent: number;
    total: number;
    currentBatch: number;
    totalBatches: number;
  } | null>(null);
  const [gmailHealthy, setGmailHealthy] = useState<boolean | null>(null);
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  const [hideContacted, setHideContacted] = useState(true);
  const [contactedLoading, setContactedLoading] = useState(true);
  const [showSendConfirmation, setShowSendConfirmation] = useState(false);
  const [showDailyLimitInfo, setShowDailyLimitInfo] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [regeneratingPitch, setRegeneratingPitch] = useState(false);
  const [personalizing, setPersonalizing] = useState(false);
  const [personalizedBrandInfo, setPersonalizedBrandInfo] = useState<{
    brandId: string;
    campaignId: string;
    brandName: string;
  } | null>(null);
  const [showMergeTagWarning, setShowMergeTagWarning] = useState(false);
  const [showStaleContentWarning, setShowStaleContentWarning] = useState(false);
  
  // Track if content has been initialized for THIS dialog open session
  // This prevents double-setting and race conditions when brands load async
  const [contentInitialized, setContentInitialized] = useState(false);

  // Cache for personalized pitches per brand (keyed by brandId)
  const [pitchCache, setPitchCache] = useState<Record<string, { subject: string; body: string; brandName: string }>>(
    {},
  );

  const {
    isUnlocked,
    isContacted,
    unlockEmails,
    loading: unlockedEmailsLoading,
    refetch: refetchUnlocked,
    unlockedEmails,
    contactedEmails,
  } = useUnlockedEmails();

  // Track previously contacted brands in this campaign
  const [previouslyContactedBrandIds, setPreviouslyContactedBrandIds] = useState<Set<string>>(new Set());

  // Engagement metrics state
  const [includeMetrics, setIncludeMetrics] = useState(campaign?.include_engagement_metrics || false);
  const [engagementMetrics, setEngagementMetrics] = useState<EngagementMetrics>({
    totalViews: 0,
    avgEngagement: 0,
    brandsWorkedWith: 0,
    contentPieces: 0,
  });
  const [loadingMetrics, setLoadingMetrics] = useState(false);

  // Portfolio link state (replaces pitch document)
  const [portfolioSlug, setPortfolioSlug] = useState<string | null>(null);
  const [campaignPricing, setCampaignPricing] = useState<Record<string, number>>({});

  // Filter brands with valid emails - ensure decision_maker_email exists and is not empty
  const brandsWithEmail = brands.filter((b) => b.decision_maker_email && b.decision_maker_email.trim() !== "");
  const brandsWithoutEmail = brands.filter((b) => !b.decision_maker_email || b.decision_maker_email.trim() === "");

  // Filter for unlocked emails (includes contacted as they are auto-unlocked)
  const allUnlockedBrands = brandsWithEmail.filter((b) => isUnlocked(b.decision_maker_email));
  // Apply "hide previously contacted" filter - but not for single-brand campaigns (user clearly wants to re-contact)
  const unlockedBrands = (hideContacted && brands.length > 1)
    ? allUnlockedBrands.filter((b) => !previouslyContactedBrandIds.has(b.id))
    : allUnlockedBrands;
  const contactedBrands = brandsWithEmail.filter((b) => isContacted(b.decision_maker_email));
  const manuallyUnlockedBrands = brandsWithEmail.filter(
    (b) => isUnlocked(b.decision_maker_email) && !isContacted(b.decision_maker_email),
  );
  const lockedBrands = brandsWithEmail.filter((b) => !isUnlocked(b.decision_maker_email));

  // Silent Gmail health check
  const checkGmailHealth = async () => {
    if (!isGmailConnected) {
      setGmailHealthy(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke("test-gmail-connection");

      if (error || !data?.success) {
        setGmailHealthy(false);
        // Log for debugging but don't show UI
        console.warn("[EmailCampaign] Gmail health check failed:", data?.message || error?.message);
      } else {
        setGmailHealthy(true);
      }
    } catch (err) {
      console.error("[EmailCampaign] Gmail health check error:", err);
      setGmailHealthy(false);
    }
  };

  // Fetch previously contacted brands in this campaign
  const fetchPreviouslyContactedBrands = async () => {
    if (!campaign?.id) {
      setContactedLoading(false);
      return;
    }
    try {
      setContactedLoading(true);
      const { data } = await supabase
        .from("email_sequences")
        .select("brand_id")
        .eq("campaign_id", campaign.id)
        .eq("sequence_step", 1)
        .not("sent_at", "is", null);

      if (data) {
        setPreviouslyContactedBrandIds(new Set(data.map((r) => r.brand_id)));
      }
    } catch (error) {
      console.error("Error fetching previously contacted brands:", error);
    } finally {
      setContactedLoading(false);
    }
  };

  // Fetch engagement metrics and portfolio when dialog opens
  // Reset initialization flag when dialog closes
  useEffect(() => {
    if (!open) {
      setContentInitialized(false);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      fetchEngagementMetrics();
      fetchPortfolioSlug();
      fetchCampaignPricing();
      fetchPreviouslyContactedBrands();
      checkGmailHealth();
      refetchUnlocked();

      // Reset personalization state when dialog opens
      setIsPersonalized(false);
      setPersonalizedBrandInfo(null);
      
      // CRITICAL FIX: Only set content ONCE per dialog session
      // This prevents race conditions when brands load asynchronously
      // The contentInitialized flag ensures we don't overwrite content on subsequent re-renders
      if (!contentInitialized && brands.length > 0) {
        setContentInitialized(true);
        
        if (brands.length === 1) {
          // Single brand mode - start fresh, user must generate
          console.log('[EmailCampaignDialog] Single brand mode - clearing content for fresh generation');
          setSubject("");
          setBody("");
        } else {
          // Bulk mode - use campaign template with merge tags
          const templateSubject = campaign?.email_subject || "";
          const templateBody = campaign?.email_body || "";
          console.log('[EmailCampaignDialog] Loading campaign template for bulk mode:', {
            campaignId: campaign?.id,
            campaignName: campaign?.name,
            hasSubject: !!templateSubject,
            subjectPreview: templateSubject?.substring(0, 50),
            hasBody: !!templateBody,
            bodyLength: templateBody?.length
          });
          setSubject(templateSubject);
          setBody(templateBody);
        }
      }

      // Load saved metrics if any
      if (campaign?.engagement_metrics) {
        try {
          const saved =
            typeof campaign.engagement_metrics === "string"
              ? JSON.parse(campaign.engagement_metrics)
              : campaign.engagement_metrics;
          if (saved.totalViews !== undefined) {
            setEngagementMetrics(saved);
          }
        } catch {}
      }
      setIncludeMetrics(campaign?.include_engagement_metrics || false);
    } else {
      // Reset state when dialog closes
      setGmailHealthy(null);
      setIsPersonalized(false);
      setPersonalizedBrandInfo(null);
      setPitchCache({}); // Clear cache when dialog closes
      // Clear content on close for clean slate next open
      setSubject("");
      setBody("");
      setSelectedBrandIds([]);
      setShowStaleContentWarning(false);
    }
  }, [open, campaign, isGmailConnected, brands.length, contentInitialized]);

  // Auto-select unlocked contacts after ALL data loads (fixes race condition)
  // IMPORTANT: This effect ONLY handles brand selection, NOT content reset
  // Content reset is handled in the dialog open effect above (guarded by contentInitialized)
  useEffect(() => {
    if (open && !unlockedEmailsLoading && !contactedLoading && brands.length > 0) {
      const initialSelection = unlockedBrands.slice(0, DAILY_EMAIL_LIMIT).map((b) => b.id);
      setSelectedBrandIds(initialSelection);

      // REMOVED: Content reset logic that was causing the bug
      // The problem was using initialSelection.length instead of brands.length
      // Content is now managed by the dialog open effect only

      if (unlockedBrands.length > DAILY_EMAIL_LIMIT) {
        setShowDailyLimitInfo(true);
      } else {
        setShowDailyLimitInfo(false);
      }
    }
  }, [open, unlockedEmailsLoading, contactedLoading, brands, unlockedEmails, contactedEmails, previouslyContactedBrandIds]);

  // Clean up selected brands when "hide contacted" filter changes
  useEffect(() => {
    if (hideContacted && previouslyContactedBrandIds.size > 0) {
      setSelectedBrandIds(prev => 
        prev.filter(id => !previouslyContactedBrandIds.has(id))
      );
    }
  }, [hideContacted, previouslyContactedBrandIds]);

  // Detect missing merge tags when multiple brands are selected
  const detectMissingMergeTags = (content: string): boolean => {
    const hasBrandTag = content.includes('{{brand_name}}');
    const hasDecisionMakerTag = content.includes('{{decision_maker}}');
    return !hasBrandTag && !hasDecisionMakerTag;
  };

  // Check for missing merge tags when content or selection changes
  useEffect(() => {
    if (selectedBrandIds.length > 1 && body.trim()) {
      const missingTags = detectMissingMergeTags(body);
      setShowMergeTagWarning(missingTags);
    } else {
      setShowMergeTagWarning(false);
    }
  }, [body, selectedBrandIds]);

  // Check for stale content when dialog opens in bulk mode
  // This detects if personalized content from a previous single-brand session persists
  useEffect(() => {
    if (open && brands.length > 1 && body.trim()) {
      // Check if body contains personalization that doesn't use merge tags
      const hasHardcodedPersonalization = detectMissingMergeTags(body);
      const bodyDiffersFromTemplate = body !== (campaign?.email_body || "");
      setShowStaleContentWarning(hasHardcodedPersonalization && bodyDiffersFromTemplate);
    } else {
      setShowStaleContentWarning(false);
    }
  }, [open, brands.length, body, campaign?.email_body]);

  // Reset personalization when brand selection changes
  useEffect(() => {
    // Only applies to single-brand MODE (not single-brand selection in bulk mode)
    // We use brands.length (passed to dialog) as source of truth, not selectedBrandIds.length
    if (brands.length === 1 && selectedBrandIds.length === 1) {
      const currentBrandId = selectedBrandIds[0];

      // Check if we have a cached pitch for this brand
      const cachedPitch = pitchCache[currentBrandId];
      if (cachedPitch) {
        // Restore the cached personalized pitch
        setSubject(cachedPitch.subject);
        setBody(cachedPitch.body);
        setIsPersonalized(true);
        setPersonalizedBrandInfo({
          brandId: currentBrandId,
          campaignId: campaign?.id || "",
          brandName: cachedPitch.brandName,
        });
      } else if (personalizedBrandInfo && personalizedBrandInfo.brandId !== currentBrandId) {
        // No cache and switching to a different brand - reset
        setIsPersonalized(false);
        setPersonalizedBrandInfo(null);
        setSubject("");
        setBody("");
      }
    }

    // If in bulk mode (brands.length > 1) and multiple brands are selected, revert to template
    if (brands.length > 1 && selectedBrandIds.length > 1 && isPersonalized) {
      setIsPersonalized(false);
      setPersonalizedBrandInfo(null);
      // Revert to campaign template for bulk sends
      setSubject(campaign?.email_subject || "");
      setBody(campaign?.email_body || "");
    }
  }, [selectedBrandIds, pitchCache, brands.length]);

  const fetchEngagementMetrics = async () => {
    setLoadingMetrics(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch metrics from user's profile (primary source)
      const { data: profileData } = await supabase
        .from("profiles")
        .select("total_views, avg_engagement_rate, brands_worked_with, content_pieces")
        .eq("id", user.id)
        .single();

      if (profileData) {
        setEngagementMetrics({
          totalViews: profileData.total_views || 0,
          avgEngagement: profileData.avg_engagement_rate || 0,
          brandsWorkedWith: profileData.brands_worked_with || 0,
          contentPieces: profileData.content_pieces || 0,
        });
      }
    } catch (error) {
      console.error("Error fetching metrics:", error);
    } finally {
      setLoadingMetrics(false);
    }
  };

  const fetchPortfolioSlug = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("creator_portfolios")
        .select("slug, is_published")
        .eq("user_id", user.id)
        .single();

      if (data?.is_published) {
        setPortfolioSlug(data.slug);
      } else {
        setPortfolioSlug(null);
      }
    } catch (error) {
      console.error("Error fetching portfolio:", error);
      setPortfolioSlug(null);
    }
  };

  const fetchCampaignPricing = async () => {
    try {
      const { data } = await supabase
        .from("campaign_pricing")
        .select("content_type, rate")
        .eq("campaign_id", campaign?.id);

      if (data) {
        const pricingMap: Record<string, number> = {};
        data.forEach((p) => {
          pricingMap[p.content_type] = p.rate;
        });
        setCampaignPricing(pricingMap);
      }
    } catch (error) {
      console.error("Error fetching pricing:", error);
    }
  };

  const useExternalPortfolio = campaign?.use_external_portfolio ?? false;
  const externalPortfolioUrl = campaign?.external_portfolio_url || null;
  const pittchPortfolioUrl = portfolioSlug ? `https://pittch.ai/portfolio/${portfolioSlug}` : null;
  const portfolioUrl = useExternalPortfolio ? externalPortfolioUrl : pittchPortfolioUrl;
  const includePortfolioLink = campaign?.include_portfolio_link ?? true;

  const mergeTags = [
    { tag: "{{brand_name}}", description: "Brand's company name" },
    { tag: "{{decision_maker}}", description: "Decision maker's first name" },
    { tag: "{{decision_maker_title}}", description: "Decision maker's title" },
    { tag: "{{your_name}}", description: "Your name" },
    { tag: "{{category}}", description: "Brand's category" },
    ...(includeMetrics
      ? [
          { tag: "{{total_views}}", description: "Your total content views" },
          { tag: "{{avg_engagement}}", description: "Your average engagement rate" },
          { tag: "{{brands_worked_with}}", description: "Number of brands you've worked with" },
          { tag: "{{content_pieces}}", description: "Number of content pieces created" },
        ]
      : []),
  ];

  // Get first selected brand for preview
  const previewBrand = selectedBrandIds.length > 0 ? brands.find((b) => b.id === selectedBrandIds[0]) : null;

  // Replace merge tags with actual values for preview
  const getPreviewContent = (content: string, brand: any) => {
    if (!brand) return content;

    let preview = content
      .replace(/\{\{creator_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{brand_name\}\}/g, brand.name || "[Brand Name]")
      .replace(/\{\{decision_maker\}\}/g, brand.decision_maker_name ? brand.decision_maker_name.split(" ")[0] : "there")
      .replace(/\{\{decision_maker_title\}\}/g, brand.decision_maker_title || "")
      .replace(/\{\{your_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{category\}\}/g, campaign?.category || "[Category]");

    // Engagement metrics
    if (includeMetrics) {
      preview = preview
        .replace(/\{\{total_views\}\}/g, engagementMetrics.totalViews.toLocaleString())
        .replace(/\{\{avg_engagement\}\}/g, `${engagementMetrics.avgEngagement}%`)
        .replace(/\{\{brands_worked_with\}\}/g, engagementMetrics.brandsWorkedWith.toString())
        .replace(/\{\{content_pieces\}\}/g, engagementMetrics.contentPieces.toString());
    }

    return preview;
  };

  const handleGenerateWithAI = async () => {
    const template = EMAIL_TEMPLATES.find((t) => t.id === selectedTemplate);

    // Auto-enable engagement metrics if they were set up with values
    const hasValidMetrics = 
      engagementMetrics.totalViews > 0 ||
      engagementMetrics.avgEngagement > 0 ||
      engagementMetrics.brandsWorkedWith > 0 ||
      engagementMetrics.contentPieces > 0;
    
    if (hasValidMetrics && !includeMetrics) {
      setIncludeMetrics(true);
    }

    setGenerating(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke("generate-email-template", {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {
          profile,
          categories: campaign?.selected_categories || [campaign?.category],
          contentTypes: campaign?.content_types || [],
          pricing: campaignPricing,
          dealRange: {
            min: campaign?.deal_min_value,
            max: campaign?.deal_max_value,
          },
          engagementMetrics: hasValidMetrics ? engagementMetrics : null,
          templateStyle: template
            ? {
                id: template.id,
                name: template.name,
                style: template.style,
              }
            : null,
          portfolioUrl: includePortfolioLink && portfolioUrl ? portfolioUrl : null,
        },
      });

      if (error) throw error;

      if (data?.subject) setSubject(data.subject);
      if (data?.body) setBody(data.body);

      // Persist bulk pitch to campaign record so it survives navigation
      // Only for bulk mode (brands.length > 1) - direct pitches should NOT persist
      if (brands.length > 1 && campaign?.id) {
        const { error: saveError } = await supabase
          .from("campaigns")
          .update({
            email_subject: data.subject,
            email_body: data.body,
          })
          .eq("id", campaign.id);

        if (saveError) {
          console.warn("Failed to save bulk pitch template:", saveError);
        }
      }

      toast.success("Email template generated!");
    } catch (error: any) {
      console.error("Error generating email:", error);
      if (error?.message?.toLowerCase().includes("credit") || error?.message?.toLowerCase().includes("exhausted")) {
        showAICreditError();
      } else if (error?.message?.toLowerCase().includes("rate limit")) {
        showRateLimitError();
      } else {
        toast.error(error.message || "Failed to generate email template");
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleRegeneratePersonalizedPitch = async () => {
    const brandInfo = personalizedBrandInfo;

    if (!brandInfo?.brandId || !brandInfo?.campaignId) {
      toast.error("Cannot regenerate: missing brand or campaign information");
      return;
    }

    setRegeneratingPitch(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke("generate-personalized-pitch", {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {
          brandId: brandInfo.brandId,
          campaignId: brandInfo.campaignId,
          portfolioUrl: includePortfolioLink && portfolioUrl ? portfolioUrl : null,
        },
      });

      if (error) throw error;

      if (data?.subject && data?.body) {
        setSubject(data.subject);
        setBody(data.body);
        // Update the cache with regenerated pitch
        setPitchCache((prev) => ({
          ...prev,
          [brandInfo.brandId]: {
            subject: data.subject,
            body: data.body,
            brandName: brandInfo.brandName,
          },
        }));
        toast.success("New personalized pitch generated!");
      } else {
        throw new Error("Invalid response from AI");
      }
    } catch (error: any) {
      console.error("Error regenerating pitch:", error);
      if (error?.message?.toLowerCase().includes("credit") || error?.message?.toLowerCase().includes("exhausted")) {
        showAICreditError();
      } else if (error?.message?.toLowerCase().includes("rate limit")) {
        showRateLimitError();
      } else {
        toast.error(error.message || "Failed to regenerate personalized pitch");
      }
    } finally {
      setRegeneratingPitch(false);
    }
  };

  // Get the single brand if only one is selected
  const singleSelectedBrand = selectedBrandIds.length === 1 ? brands.find((b) => b.id === selectedBrandIds[0]) : null;

  const handlePersonalizeForBrand = async () => {
    if (!singleSelectedBrand || !campaign?.id) {
      toast.error("Please select exactly one brand to personalize");
      return;
    }

    setPersonalizing(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, error } = await supabase.functions.invoke("generate-personalized-pitch", {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {
          brandId: singleSelectedBrand.id,
          campaignId: campaign.id,
          portfolioUrl: includePortfolioLink && portfolioUrl ? portfolioUrl : null,
        },
      });

      if (error) throw error;

      if (data?.subject && data?.body) {
        setSubject(data.subject);
        setBody(data.body);
        setIsPersonalized(true);
        setPersonalizedBrandInfo({
          brandId: singleSelectedBrand.id,
          campaignId: campaign.id,
          brandName: singleSelectedBrand.name,
        });
        // Cache the personalized pitch for this brand
        setPitchCache((prev) => ({
          ...prev,
          [singleSelectedBrand.id]: {
            subject: data.subject,
            body: data.body,
            brandName: singleSelectedBrand.name,
          },
        }));
        toast.success(`Pitch personalized for ${singleSelectedBrand.name}!`);
      } else {
        throw new Error("Invalid response from AI");
      }
    } catch (error: any) {
      console.error("Error personalizing pitch:", error);
      if (error?.message?.toLowerCase().includes("credit") || error?.message?.toLowerCase().includes("exhausted")) {
        showAICreditError();
      } else if (error?.message?.toLowerCase().includes("rate limit")) {
        showRateLimitError();
      } else {
        toast.error(error.message || "Failed to personalize pitch");
      }
    } finally {
      setPersonalizing(false);
    }
  };

  const insertMergeTag = (tag: string) => {
    const textarea = bodyRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newBody = body.substring(0, start) + tag + body.substring(end);
      setBody(newBody);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + tag.length, start + tag.length);
      }, 0);
    } else {
      setBody(body + tag);
    }
    setShowMergeTags(false);
  };

  const toggleBrandSelection = (brandId: string) => {
    const brand = unlockedBrands.find((b) => b.id === brandId);
    if (!brand) {
      toast.error("This email must be unlocked first");
      return;
    }

    setSelectedBrandIds((prev) => {
      if (prev.includes(brandId)) {
        return prev.filter((id) => id !== brandId);
      } else {
        // Enforce daily sending limit
        if (prev.length >= DAILY_EMAIL_LIMIT) {
          setShowDailyLimitInfo(true);
          return prev; // Don't add more
        }
        return [...prev, brandId];
      }
    });
  };

  const selectAll = () => {
    // Select unlocked contacts up to daily limit
    const idsToSelect = unlockedBrands.slice(0, DAILY_EMAIL_LIMIT).map((b) => b.id);
    setSelectedBrandIds(idsToSelect);

    // Show limit info if there are more brands than the daily limit
    if (unlockedBrands.length > DAILY_EMAIL_LIMIT) {
      setShowDailyLimitInfo(true);
    }
  };

  const deselectAll = () => {
    setSelectedBrandIds([]);
  };

  const handleSendButtonClick = () => {
    // Check Gmail connection first
    if (!isGmailConnected) {
      setShowGmailPrompt(true);
      return;
    }

    // Check Gmail health (silent pre-check result)
    if (gmailHealthy === false) {
      toast.error("Gmail connection has issues. Please go to Settings, disconnect your Gmail, and reconnect it.", {
        duration: 8000,
      });
      return;
    }

    if (!subject.trim() || !body.trim()) {
      toast.error("Please fill in both subject and body");
      return;
    }

    if (selectedBrandIds.length === 0) {
      toast.error("Please select at least one contact to send to");
      return;
    }

    // Show confirmation dialog
    setShowSendConfirmation(true);
  };

  const handleConfirmSend = async () => {
    setShowSendConfirmation(false);
    setSending(true);
    const BATCH_SIZE = 15;
    const totalBatches = Math.ceil(selectedBrandIds.length / BATCH_SIZE);
    setSendingProgress({ sent: 0, total: selectedBrandIds.length, currentBatch: 1, totalBatches });

    try {
      // First update the campaign with the email template and engagement metrics
      const { error: updateError } = await supabase
        .from("campaigns")
        .update({
          email_subject: subject,
          email_body: body,
          include_engagement_metrics: includeMetrics,
          engagement_metrics: includeMetrics ? JSON.parse(JSON.stringify(engagementMetrics)) : null,
        })
        .eq("id", campaign.id);

      if (updateError) throw updateError;

      // Send emails in batches to avoid timeouts
      let totalSent = 0;
      let totalFailed = 0;
      let totalDuplicateBrands = 0;
      let totalUnsubscribed = 0;
      let offset = 0;
      let hasMore = true;
      let currentBatch = 1;

      while (hasMore) {
        const { data, error } = await supabase.functions.invoke("send-pitch-emails", {
          body: {
            campaignId: campaign.id,
            brandIds: selectedBrandIds,
            offset,
            batchSize: BATCH_SIZE,
          },
        });

        if (error) {
          // Try to extract the actual error message from the response body
          let errorMessage = error.message;
          let errorCode = "";

          try {
            // For FunctionsHttpError, the response body is in error.context
            if ("context" in error && error.context) {
              const errorBody = await (error.context as Response).json();
              errorMessage = errorBody.message || errorBody.error || error.message;
              errorCode = errorBody.code || "";
            }
          } catch (parseError) {
            console.error("Failed to parse error body:", parseError);
          }

          const enrichedError = new Error(errorMessage);
          (enrichedError as any).code = errorCode;
          throw enrichedError;
        }

        if (data.error) {
          const err = new Error(data.message || data.error);
          (err as any).code = data.code || "";
          throw err;
        }

        totalSent += data.sent || 0;
        totalFailed += data.failed || 0;
        totalDuplicateBrands = data.duplicateBrands || 0; // This is a count, not cumulative
        totalUnsubscribed += data.unsubscribed || 0;
        hasMore = data.hasMore || false;
        offset = data.nextOffset || 0;
        currentBatch++;

        // Update progress
        setSendingProgress({
          sent: totalSent,
          total: selectedBrandIds.length,
          currentBatch: Math.min(currentBatch, totalBatches),
          totalBatches,
        });
      }

      // If Pro user has sequences, schedule follow-ups for sent brands
      if (canUseEmailSequences && sequences.length > 0 && totalSent > 0) {
        const sentBrands = brands.filter((b) => selectedBrandIds.includes(b.id));
        const now = new Date();
        for (const brand of sentBrands) {
          for (const seq of sequences) {
            const scheduledDate = new Date(now);
            scheduledDate.setDate(scheduledDate.getDate() + seq.delayDays);

            await supabase.from("email_sequences").insert({
              campaign_id: campaign.id,
              brand_id: brand.id,
              subject: seq.subject,
              body: seq.body,
              sequence_step: sequences.indexOf(seq) + 2,
              scheduled_at: scheduledDate.toISOString(),
            });
          }
        }
        const duplicateNote = totalDuplicateBrands > 0 ? ` (${totalDuplicateBrands} were re-sent)` : "";
        toast.success(`Sent ${totalSent} emails and scheduled ${sequences.length} follow-ups!${duplicateNote}`);
      } else if (totalSent > 0) {
        const duplicateNote = totalDuplicateBrands > 0 ? ` (${totalDuplicateBrands} were re-sent)` : "";
        const unsubNote = totalUnsubscribed > 0 ? ` ${totalUnsubscribed} Unsubscribed.` : "";
        toast.success(`Successfully sent ${totalSent} emails.${unsubNote}${duplicateNote}`);
      } else if (totalUnsubscribed > 0) {
        // All selected brands were unsubscribed - silently close (no toast)
      } else {
        toast.error("No emails were sent. Please check that contacts have valid email addresses.");
      }

      refetch(); // Refresh subscription usage
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error sending emails:", error);

      // Check for daily limit reached error
      const isDailyLimitError =
        error.code === "DAILY_LIMIT_REACHED" ||
        error.message?.includes("daily email limit") ||
        error.message?.includes("DAILY_LIMIT_REACHED");

      // Check if this is a Gmail scope error requiring re-authorization
      const isGmailScopeError =
        error.code === "GMAIL_SCOPE_ERROR" ||
        error.message?.includes("Gmail needs to be reconnected") ||
        error.message?.includes("GMAIL_SCOPE_ERROR") ||
        error.message?.includes("insufficient authentication scopes") ||
        error.message?.includes("send permissions");

      if (isDailyLimitError) {
        toast.error(
          "You've reached your daily email sending limit (100/day). This resets at midnight UTC. Try again tomorrow!",
          { duration: 8000 },
        );
      } else if (isGmailScopeError) {
        toast.error(
          "Gmail needs to be reconnected. Please go to Settings, disconnect your Gmail, and reconnect it to grant send permissions.",
          { duration: 8000 },
        );
      } else {
        toast.error(error.message || "Failed to send emails");
      }
    } finally {
      setSending(false);
      setSendingProgress(null);
    }
  };

  return (
    <>
      <ResponsiveDialog
        open={open}
        onOpenChange={(isOpen) => {
          // Prevent closing while sending emails
          if (sending) return;
          onOpenChange(isOpen);
        }}
      >
        <ResponsiveDialogContent className="w-[95vw] max-w-2xl h-[90vh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden p-0">
          <ResponsiveDialogHeader className="flex-shrink-0 p-4 sm:p-6 pb-0">
            <ResponsiveDialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <Send className="h-5 w-5" />
              Send Pitch to Brands
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 sm:space-y-6 p-4 sm:p-6 pt-4">
            {/* Preview Toggle */}
            {(subject || body) && previewBrand && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-muted/50 rounded-lg border">
                <div className="flex items-center gap-2 flex-wrap">
                  <Eye className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Preview Mode</span>
                  {showPreview && (
                    <Badge variant="secondary" className="text-xs truncate max-w-[150px]">
                      Previewing: {previewBrand.name}
                    </Badge>
                  )}
                </div>
                <Switch checked={showPreview} onCheckedChange={setShowPreview} />
              </div>
            )}

            {/* Campaign Templates */}
            <div className={cn("space-y-3", showPreview && "hidden")}>
              <Label className="text-sm font-medium">Campaign Templates</Label>
              <div className="space-y-2">
                {EMAIL_TEMPLATES.map((template) => {
                  const Icon = template.icon;
                  const isSelected = selectedTemplate === template.id;

                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => setSelectedTemplate(isSelected ? null : template.id)}
                      className={cn(
                        "w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all",
                        "hover:bg-accent/50 hover:border-primary/30",
                        isSelected ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border bg-card",
                      )}
                    >
                      <div
                        className={cn(
                          "flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center mt-0.5",
                          isSelected ? "bg-primary/10 text-primary" : "text-muted-foreground",
                        )}
                      >
                        {isSelected ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("font-medium text-sm", isSelected ? "text-primary" : "text-foreground")}>
                          {template.name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{template.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject Line */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Label htmlFor="subject">Subject Line</Label>
                  {isPersonalized && (
                    <Badge
                      variant="secondary"
                      className="text-xs gap-1 bg-gradient-to-r from-purple-500/10 to-pink-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800"
                    >
                      <Wand2 className="h-3 w-3" />
                      AI Personalized for {personalizedBrandInfo?.brandName || "brand"}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn("text-xs", subject.length > 60 ? "text-amber-500" : "text-muted-foreground")}>
                    {subject.length}/60 {subject.length > 60 && "(may be truncated)"}
                  </span>
                </div>
              </div>
              {showPreview && previewBrand ? (
                <div className="p-3 bg-muted/30 border rounded-md min-h-[40px]">
                  <p className="text-sm">{getPreviewContent(subject, previewBrand)}</p>
                </div>
              ) : (
                <Input
                  id="subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter your email subject..."
                  className="w-full"
                  maxLength={200}
                />
              )}
            </div>

            {/* Email Body */}
            <div className="space-y-2">
              <Label htmlFor="body">Email Body</Label>
              {showPreview && previewBrand ? (
                <div className="p-4 bg-muted/30 border rounded-lg min-h-[150px] max-h-[300px] overflow-y-auto">
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    {getPreviewContent(body, previewBrand)
                      .split("\n")
                      .map((line, i) => (
                        <p key={i} className="mb-2 text-sm">
                          {line || <br />}
                        </p>
                      ))}
                    {/* Email Signature Preview */}
                    <div className="border-t border-muted-foreground/30 pt-3 mt-4 [&>*]:my-0">
                      <SignaturePreview
                        imageUrl={profile?.signature_image_url}
                        fullName={profile?.full_name}
                        jobTitle={profile?.job_title}
                        company={profile?.company}
                        phone={profile?.phone}
                        email={profile?.signature_email || profile?.email}
                        website={profile?.website}
                        instagram={profile?.social_instagram}
                        tiktok={profile?.social_tiktok}
                        youtube={profile?.social_youtube}
                        facebook={profile?.social_facebook}
                        linkedin={profile?.social_linkedin}
                        twitter={profile?.social_twitter}
                        hideLabel
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <Textarea
                  id="body"
                  ref={bodyRef}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your pitch email..."
                  className="min-h-[150px] w-full resize-none"
                />
              )}
            </div>

            {/* Actions Row - hide in preview mode */}
            {!showPreview && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowMergeTags(!showMergeTags)}
                    className="gap-2"
                  >
                    <Tag className="h-4 w-4" />
                    <span className="hidden sm:inline">Merge Tags</span>
                    <span className="sm:hidden">Tags</span>
                  </Button>

                  {showMergeTags && (
                    <div className="absolute top-full left-0 mt-2 p-3 bg-popover border rounded-lg shadow-lg z-50 w-[calc(100vw-3rem)] sm:w-auto sm:min-w-[280px] max-w-[320px]">
                      <p className="text-sm text-muted-foreground mb-2">Click to insert:</p>
                      <div className="space-y-1 max-h-[200px] overflow-y-auto">
                        {mergeTags.map((item) => (
                          <button
                            key={item.tag}
                            type="button"
                            onClick={() => insertMergeTag(item.tag)}
                            className="w-full text-left px-2 sm:px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors"
                          >
                            <code className="text-primary text-xs sm:text-sm">{item.tag}</code>
                            <span className="text-muted-foreground ml-1 sm:ml-2 text-xs sm:text-sm">
                              - {item.description}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateWithAI}
                  disabled={generating || personalizing}
                  className="gap-2"
                >
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                  <span className="hidden sm:inline">Generate with AI</span>
                  <span className="sm:hidden">AI</span>
                </Button>

                {/* Personalize for Brand button - only shown when single brand is selected */}
                {singleSelectedBrand && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handlePersonalizeForBrand}
                    disabled={personalizing || generating}
                    className="gap-2"
                  >
                    {personalizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCircle className="h-4 w-4" />}
                    <span className="hidden sm:inline">
                      Personalize for{" "}
                      {singleSelectedBrand.name.length > 15
                        ? singleSelectedBrand.name.substring(0, 15) + "..."
                        : singleSelectedBrand.name}
                    </span>
                    <span className="sm:hidden">Personalize</span>
                  </Button>
                )}

                {/* Regenerate button when personalized */}
                {isPersonalized && personalizedBrandInfo && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRegeneratePersonalizedPitch}
                    disabled={regeneratingPitch || personalizing || generating}
                    className="gap-2 text-muted-foreground"
                  >
                    {regeneratingPitch ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">Regenerate</span>
                  </Button>
                )}
              </div>
            )}

            {/* Engagement Metrics Toggle */}
            <div className="space-y-3 p-4 border rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="include-metrics" className="font-medium">
                    Include Engagement Metrics
                  </Label>
                  <Badge variant="outline" className="text-xs">
                    Optional
                  </Badge>
                </div>
                <Switch id="include-metrics" checked={includeMetrics} onCheckedChange={setIncludeMetrics} />
              </div>

              {includeMetrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-2">
                  <div className="text-center p-2 bg-muted/50 rounded">
                    <p className="text-lg font-semibold">{engagementMetrics.totalViews.toLocaleString()}</p>
                    <p className="text-[10px] text-muted-foreground">Total Views</p>
                  </div>
                  <div className="text-center p-2 bg-muted/50 rounded">
                    <p className="text-lg font-semibold">{engagementMetrics.avgEngagement}%</p>
                    <p className="text-[10px] text-muted-foreground">Avg Engagement</p>
                  </div>
                  <div className="text-center p-2 bg-muted/50 rounded">
                    <p className="text-lg font-semibold">{engagementMetrics.brandsWorkedWith}</p>
                    <p className="text-[10px] text-muted-foreground">Brands</p>
                  </div>
                  <div className="text-center p-2 bg-muted/50 rounded">
                    <p className="text-lg font-semibold">{engagementMetrics.contentPieces}</p>
                    <p className="text-[10px] text-muted-foreground">Content</p>
                  </div>
                </div>
              )}

              {includeMetrics &&
              engagementMetrics.totalViews === 0 &&
              engagementMetrics.brandsWorkedWith === 0 &&
              engagementMetrics.avgEngagement === 0 &&
              engagementMetrics.contentPieces === 0 ? (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Add your metrics in Settings → Engagement Metrics to include them in emails
                </p>
              ) : (
                includeMetrics && (
                  <p className="text-xs text-muted-foreground">
                    Use merge tags like {"{{total_views}}"} or {"{{avg_engagement}}"} in your email, or let AI include
                    them naturally.
                  </p>
                )
              )}
            </div>

            {/* Stale Content Warning - shown when bulk mode has content from previous single-brand session */}
            {showStaleContentWarning && selectedBrandIds.length > 1 && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-orange-500/10 border border-orange-500/30">
                <AlertTriangle className="h-4 w-4 text-orange-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-orange-600 dark:text-orange-400">Content may be from a previous session</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    This content appears to be personalized for a specific brand. 
                    For bulk emails, click "Generate with AI" to create a template with merge tags, 
                    or manually add {"{{brand_name}}"} and {"{{decision_maker}}"} tags.
                  </p>
                  <Button 
                    type="button"
                    variant="outline" 
                    size="sm" 
                    className="mt-2"
                    onClick={() => {
                      setSubject(campaign?.email_subject || "");
                      setBody(campaign?.email_body || "");
                      setShowStaleContentWarning(false);
                    }}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Reset to Campaign Template
                  </Button>
                </div>
              </div>
            )}

            {/* Merge Tag Warning - shown when multiple brands selected but content lacks personalization */}
            {showMergeTagWarning && selectedBrandIds.length > 1 && !showStaleContentWarning && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-600 dark:text-amber-400">Email may not be personalized</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    This email doesn't contain personalization tags like {"{{brand_name}}"} or {"{{decision_maker}}"}. 
                    All {selectedBrandIds.length} recipients will receive identical content. 
                    Click "Merge Tags" to add personalization, or regenerate with AI.
                  </p>
                </div>
              </div>
            )}

            {/* Portfolio Link Info */}
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
              {includePortfolioLink && portfolioUrl ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-sm text-muted-foreground">
                    Portfolio link will be included
                  </span>
                  <Badge variant="secondary" className="ml-auto">
                    Auto-included
                  </Badge>
                </>
              ) : includePortfolioLink && !portfolioUrl ? (
                <>
                  <Link2 className="h-4 w-4 text-amber-500" />
                  <span className="text-sm text-muted-foreground flex-1">
                    Create a portfolio to include in your pitches
                  </span>
                  <a 
                    href="/portfolio/edit" 
                    className="text-sm text-primary hover:underline font-medium"
                  >
                    Create Portfolio →
                  </a>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Portfolio link disabled for this campaign
                  </span>
                  <Badge variant="outline" className="ml-auto">
                    Disabled
                  </Badge>
                </>
              )}
            </div>

            {/* Contact Selection */}
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Label className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Select Contacts
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge variant="outline" className="ml-2 cursor-help">
                          {selectedBrandIds.length} / {DAILY_EMAIL_LIMIT} selected
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          {unlockedBrands.length} unlocked • {lockedBrands.length} locked
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  {/* Daily limit help icon - only shown when limit matters */}
                  {showDailyLimitInfo && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="flex items-center gap-1 text-amber-500 cursor-help">
                            <AlertCircle className="h-4 w-4" />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p className="font-medium">Daily Sending Limit</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            You can send up to 100 emails per day due to email provider limits. This resets at midnight
                            UTC. You have {unlockedBrands.length} unlocked contacts - send 100 today and the rest
                            tomorrow!
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </Label>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={selectAll}
                    disabled={
                      selectedBrandIds.length >= Math.min(DAILY_EMAIL_LIMIT, unlockedBrands.length) ||
                      unlockedBrands.length === 0
                    }
                  >
                    Select All ({Math.min(DAILY_EMAIL_LIMIT, unlockedBrands.length)})
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={deselectAll}
                    disabled={selectedBrandIds.length === 0}
                  >
                    Deselect All
                  </Button>
                </div>
              </div>

              {/* Filter toggle for previously contacted - only show in bulk mode */}
              {brands.length > 1 && previouslyContactedBrandIds.size > 0 && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50 border">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <span className="text-sm text-muted-foreground">
                      {previouslyContactedBrandIds.size} contact{previouslyContactedBrandIds.size !== 1 ? "s" : ""}{" "}
                      previously emailed
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="hide-contacted" className="text-sm cursor-pointer">
                      Show new only
                    </Label>
                    <Switch id="hide-contacted" checked={hideContacted} onCheckedChange={setHideContacted} />
                  </div>
                </div>
              )}

              {/* Duplicate warning banner */}
              {(() => {
                const duplicateSelectedCount = selectedBrandIds.filter((id) =>
                  previouslyContactedBrandIds.has(id),
                ).length;
                if (duplicateSelectedCount > 0) {
                  return (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 mb-3">
                      <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                          Duplicate emails warning
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {duplicateSelectedCount} of your selected contacts have already been emailed in this campaign.
                        </p>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Select All / Deselect All */}
              {!unlockedEmailsLoading && unlockedBrands.length > 0 && (
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">
                    {selectedBrandIds.length} of {unlockedBrands.length} selected
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      const allUnlockedIds = unlockedBrands.slice(0, DAILY_EMAIL_LIMIT).map((b) => b.id);
                      const allSelected = allUnlockedIds.every((id) => selectedBrandIds.includes(id));

                      if (allSelected) {
                        setSelectedBrandIds([]);
                      } else {
                        setSelectedBrandIds(allUnlockedIds);
                      }
                    }}
                  >
                    {unlockedBrands.slice(0, DAILY_EMAIL_LIMIT).every((b) => selectedBrandIds.includes(b.id))
                      ? "Deselect All"
                      : "Select All"}
                  </Button>
                </div>
              )}

              {unlockedEmailsLoading ? (
                <div className="flex items-center justify-center py-8 h-[200px] border rounded-lg">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">Loading contacts...</span>
                </div>
              ) : (
                <ScrollArea className="h-[200px] border rounded-lg p-2">
                  <div className="space-y-1">
                    {/* Unlocked brands - selectable (no quota limits) */}
                    {unlockedBrands.map((brand) => {
                      const isSelected = selectedBrandIds.includes(brand.id);
                      const isPreviouslyContacted = previouslyContactedBrandIds.has(brand.id);

                      return (
                        <div
                          key={brand.id}
                          className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 transition-colors"
                        >
                          <Checkbox checked={isSelected} onCheckedChange={() => toggleBrandSelection(brand.id)} />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate flex items-center gap-1.5">
                              {brand.name}
                              {isPreviouslyContacted && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                        <AlertTriangle className="h-3 w-3" />
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>Already emailed in this campaign</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {brand.decision_maker_name} • {brand.decision_maker_email}
                              {isPreviouslyContacted && (
                                <span className="ml-1 text-amber-600 dark:text-amber-400">(previously contacted)</span>
                              )}
                            </p>
                          </div>
                          <CheckCircle2 className="h-3 w-3 text-green-500 flex-shrink-0" />
                        </div>
                      );
                    })}

                    {/* Locked brands - not selectable */}
                    {lockedBrands.length > 0 && (
                      <>
                        <div className="py-2 px-2 text-xs text-muted-foreground border-t mt-2 flex items-center justify-between">
                          <span>{lockedBrands.length} locked email(s)</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs gap-1"
                            onClick={() => setUnlockDialogOpen(true)}
                            disabled={unlockedEmailsLoading}
                          >
                            {unlockedEmailsLoading ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Unlock className="h-3 w-3" />
                            )}
                            {unlockedEmailsLoading ? "Loading..." : "Unlock"}
                          </Button>
                        </div>
                        {lockedBrands.slice(0, 3).map((brand) => (
                          <div key={brand.id} className="flex items-center gap-3 p-2 rounded-md opacity-50">
                            <Checkbox disabled checked={false} />
                            <div className="flex-1">
                              <p className="font-medium text-sm">{brand.name}</p>
                              <p className="text-xs text-muted-foreground blur-sm select-none">
                                {brand.decision_maker_email?.replace(/(.{3}).*(@.*)/, "$1***$2")}
                              </p>
                            </div>
                            <Lock className="h-3 w-3 text-muted-foreground" />
                          </div>
                        ))}
                        {lockedBrands.length > 3 && (
                          <p className="text-xs text-muted-foreground text-center py-1">
                            +{lockedBrands.length - 3} more locked
                          </p>
                        )}
                      </>
                    )}

                    {brandsWithoutEmail.length > 0 && (
                      <>
                        <div className="py-2 px-2 text-xs text-muted-foreground border-t mt-2">
                          {brandsWithoutEmail.length} contact(s) without email address:
                        </div>
                        {brandsWithoutEmail.map((brand) => (
                          <div key={brand.id} className="flex items-center gap-3 p-2 rounded-md opacity-50">
                            <Checkbox disabled checked={false} />
                            <div className="flex-1">
                              <p className="font-medium text-sm">{brand.name}</p>
                              <p className="text-xs text-muted-foreground">No email address</p>
                            </div>
                          </div>
                        ))}
                      </>
                    )}

                    {brands.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">No contacts found</div>
                    )}
                  </div>
                </ScrollArea>
              )}
            </div>

            {/* Email Sequence Builder - Pro Only */}
            {canUseEmailSequences ? (
              <EmailSequenceBuilder
                sequences={sequences}
                onSequencesChange={setSequences}
                maxSteps={3}
                profile={profile}
                categories={campaign?.selected_categories || [campaign?.category]}
                contentTypes={campaign?.content_types || []}
                initialSubject={subject}
              />
            ) : (
              <div className="border border-dashed rounded-lg p-4 bg-muted/20">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Lock className="h-4 w-4" />
                  <span className="text-sm">Multi-step email sequences</span>
                  <Badge variant="outline" className="text-xs">
                    Pro
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Upgrade to Pro to send automated follow-up emails</p>
              </div>
            )}

            {/* Sending Progress Bar */}
            {sending && sendingProgress && (
              <div className="space-y-2 p-4 bg-muted/30 rounded-lg border">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="font-medium">
                      Sending batch {sendingProgress.currentBatch} of {sendingProgress.totalBatches}...
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    {sendingProgress.sent} / {sendingProgress.total} emails
                  </span>
                </div>
                <Progress value={(sendingProgress.sent / sendingProgress.total) * 100} className="h-2" />
                <p className="text-xs text-muted-foreground text-center">
                  Please wait while we send your emails in batches to ensure delivery...
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons - Fixed at bottom */}
          <div className="flex-shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 border-t p-4 sm:p-6 bg-background">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={sending}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendButtonClick}
              disabled={sending || selectedBrandIds.length === 0}
              className="w-full sm:w-auto gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send to Selected ({selectedBrandIds.length})
                </>
              )}
            </Button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      {/* Enhanced Email Preview Confirmation */}
      <EmailPreviewConfirmation
        open={showSendConfirmation}
        onOpenChange={setShowSendConfirmation}
        onConfirm={handleConfirmSend}
        sending={sending}
        selectedBrandIds={selectedBrandIds}
        brands={brands}
        subject={subject}
        body={body}
        profile={profile}
        sequences={sequences}
        includeMetrics={includeMetrics}
        engagementMetrics={engagementMetrics}
        campaign={campaign}
        previouslyContactedBrandIds={previouslyContactedBrandIds}
      />

      <GmailConnectionPrompt open={showGmailPrompt} onOpenChange={setShowGmailPrompt} />

      <UnlockEmailsDialog
        open={unlockDialogOpen}
        onOpenChange={setUnlockDialogOpen}
        brands={brands}
        onSuccess={() => {
          refetchUnlocked();
          refetch();
        }}
        isUnlocked={isUnlocked}
        isContacted={isContacted}
        unlockEmails={unlockEmails}
        refetchUnlocked={refetchUnlocked}
      />
    </>
  );
};

export default EmailCampaignDialog;
