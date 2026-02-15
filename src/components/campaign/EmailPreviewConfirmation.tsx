import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SignaturePreview } from "@/components/settings/SignaturePreview";
import {
  Send,
  Loader2,
  Mail,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";

interface EmailSequenceStep {
  id: string;
  delayDays: number;
  subject: string;
  body: string;
}

interface EngagementMetrics {
  totalViews: number;
  avgEngagement: number;
  brandsWorkedWith: number;
  contentPieces: number;
}

interface EmailPreviewConfirmationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  sending: boolean;
  selectedBrandIds: string[];
  brands: any[];
  subject: string;
  body: string;
  profile: any;
  sequences: EmailSequenceStep[];
  includeMetrics: boolean;
  engagementMetrics: EngagementMetrics;
  campaign: any;
  previouslyContactedBrandIds: Set<string>;
}

// Helper function to convert URLs to clickable links (excludes trailing punctuation)
const renderContentWithLinks = (content: string) => {
  // Regex that excludes trailing punctuation from URLs
  const urlRegex = /(https?:\/\/[^\s.,!?:;)\]"']+)/g;
  const parts = content.split(urlRegex);
  
  return parts.map((part, index) => {
    // Need a fresh regex test since global flag affects lastIndex
    const testRegex = /^https?:\/\/[^\s.,!?:;)\]"']+$/;
    if (testRegex.test(part)) {
      return (
        <a 
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary/80"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const EmailPreviewConfirmation = ({
  open,
  onOpenChange,
  onConfirm,
  sending,
  selectedBrandIds,
  brands,
  subject,
  body,
  profile,
  sequences,
  includeMetrics,
  engagementMetrics,
  campaign,
  previouslyContactedBrandIds,
}: EmailPreviewConfirmationProps) => {
  const [confirmed, setConfirmed] = useState(false);
  const [selectedPreviewBrandId, setSelectedPreviewBrandId] = useState<string>("");

  // Detect if content has merge tags for personalization
  const hasMergeTags = useMemo(() => {
    const hasBrandTag = subject.includes('{{brand_name}}') || body.includes('{{brand_name}}');
    const hasDecisionMakerTag = body.includes('{{decision_maker}}');
    return hasBrandTag || hasDecisionMakerTag;
  }, [subject, body]);

  // Initialize selected preview brand when dialog opens
  useEffect(() => {
    if (open && selectedBrandIds.length > 0) {
      setSelectedPreviewBrandId(selectedBrandIds[0]);
    }
  }, [open, selectedBrandIds]);

  // Reset confirmation when dialog opens/closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setConfirmed(false);
    }
    onOpenChange(newOpen);
  };

  // Get the selected brand for preview
  const previewBrand = brands.find((b) => b.id === selectedPreviewBrandId) || 
    (selectedBrandIds.length > 0 ? brands.find((b) => b.id === selectedBrandIds[0]) : null);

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

    // Normalize spacing: replace 3+ consecutive newlines with exactly 2 (one blank line)
    preview = preview.replace(/\n{3,}/g, '\n\n');

    return preview;
  };

  const duplicateCount = selectedBrandIds.filter((id) => previouslyContactedBrandIds.has(id)).length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Review Your Email Before Sending
          </DialogTitle>
          <DialogDescription>
            Preview how your email will look. Each brand will receive a personalized version with their specific details.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto max-h-[calc(90vh-200px)] pr-2">
          <div className="space-y-4 px-1 py-2">
            {/* Brand Selector - only show when multiple brands selected AND content has merge tags */}
            {selectedBrandIds.length > 1 && hasMergeTags && (
              <div className="flex items-center gap-2">
                <Label className="text-sm text-muted-foreground whitespace-nowrap">
                  Previewing for:
                </Label>
                <Select 
                  value={selectedPreviewBrandId} 
                  onValueChange={setSelectedPreviewBrandId}
                >
                  <SelectTrigger className="w-full max-w-[250px]">
                    <SelectValue placeholder="Select a brand" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedBrandIds.map((id) => {
                      const brand = brands.find((b) => b.id === id);
                      return (
                        <SelectItem key={id} value={id}>
                          {brand?.name || "Unknown Brand"}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Static content warning - when no merge tags detected */}
            {selectedBrandIds.length > 1 && !hasMergeTags && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-amber-600 dark:text-amber-400">Static content detected</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    All {selectedBrandIds.length} recipients will receive this exact email without personalization.
                    Go back and add {"{{brand_name}}"} or {"{{decision_maker}}"} tags, or regenerate with AI.
                  </p>
                </div>
              </div>
            )}

            {/* Duplicate Warning */}
            {duplicateCount > 0 && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0" />
                <span className="text-sm text-destructive">
                  {duplicateCount} of these have been contacted before in this campaign
                </span>
              </div>
            )}

            {/* Email Preview */}
            <div className="border rounded-lg overflow-hidden">
              {/* Subject Line */}
              <div className="bg-muted/50 p-3 border-b">
                <p className="text-xs text-muted-foreground mb-1">Subject:</p>
                <p className="font-medium text-sm break-words">
                  {getPreviewContent(subject, previewBrand)}
                </p>
              </div>

              {/* Email Body */}
              <div className="p-4 space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Email Body:</p>
                  <div className="text-sm whitespace-pre-wrap leading-relaxed bg-background p-3 rounded border">
                    {renderContentWithLinks(getPreviewContent(body, previewBrand))}
                  </div>
                </div>

                {/* Signature Preview */}
                {profile && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">Signature:</p>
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
                  </>
                )}
              </div>
            </div>

            {/* Follow-up Sequences */}
            {sequences.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">Follow-up Sequence</span>
                  <Badge variant="secondary" className="text-xs">
                    {sequences.length} follow-up{sequences.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
                <div className="space-y-2 pl-6">
                  {sequences.map((seq, index) => (
                    <div key={seq.id} className="border rounded-lg p-3 bg-muted/30">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs">
                          Day {seq.delayDays}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Follow-up #{index + 1}
                        </span>
                      </div>
                      <p className="text-sm font-medium mb-1">
                        {getPreviewContent(seq.subject, previewBrand)}
                      </p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {renderContentWithLinks(getPreviewContent(seq.body, previewBrand))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Note */}
            {selectedBrandIds.length > 1 && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-primary/10 border border-primary/30">
                <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-xs text-foreground">
                  You're previewing the email for <strong>{previewBrand?.name}</strong>. 
                  Use the dropdown above to preview other brands. Each recipient will see their personalized version.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Confirmation Checkbox & Actions */}
        <div className="shrink-0 space-y-4 pt-4 border-t">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
            <Checkbox
              id="confirm-review"
              checked={confirmed}
              onCheckedChange={(checked) => setConfirmed(checked === true)}
              className="mt-0.5"
            />
            <Label
              htmlFor="confirm-review"
              className="text-sm cursor-pointer leading-relaxed"
            >
              I have reviewed this email and confirm it's ready to send. I understand this will send to{" "}
              <strong>{selectedBrandIds.length}</strong> recipient{selectedBrandIds.length !== 1 ? "s" : ""}.
            </Label>
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={sending}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              onClick={onConfirm}
              disabled={!confirmed || sending}
              className="w-full sm:w-auto gap-2"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send to {selectedBrandIds.length} Brand{selectedBrandIds.length !== 1 ? "s" : ""}
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EmailPreviewConfirmation;
