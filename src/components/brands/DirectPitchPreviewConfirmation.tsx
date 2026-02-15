import { useState } from "react";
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
import { SignaturePreview } from "@/components/settings/SignaturePreview";
import {
  Send,
  Loader2,
  Mail,
  Clock,
  User,
  Building2,
  Link,
  ExternalLink,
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
}

interface DirectPitchPreviewConfirmationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  sending: boolean;
  brandName: string;
  recipientEmail: string;
  recipientName?: string | null;
  recipientTitle?: string | null;
  subject: string;
  body: string;
  profile: FullProfile | null;
  sequences: EmailSequenceStep[];
  includeMetrics: boolean;
  engagementMetrics: EngagementMetrics;
  includePortfolio?: boolean;
  portfolioUrl?: string | null;
  brandCategory?: string | null;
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

const DirectPitchPreviewConfirmation = ({
  open,
  onOpenChange,
  onConfirm,
  sending,
  brandName,
  recipientEmail,
  recipientName,
  recipientTitle,
  subject,
  body,
  profile,
  sequences,
  includeMetrics,
  engagementMetrics,
  includePortfolio,
  portfolioUrl,
  brandCategory,
}: DirectPitchPreviewConfirmationProps) => {
  const [confirmed, setConfirmed] = useState(false);

  // Reset confirmation when dialog opens/closes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setConfirmed(false);
    }
    onOpenChange(newOpen);
  };

  // Replace merge tags with actual values for preview
  const getPreviewContent = (content: string) => {
    let preview = content
      .replace(/\{\{brand_name\}\}/g, brandName)
      .replace(/\{\{decision_maker\}\}/g, recipientName ? recipientName.split(" ")[0] : "there")
      .replace(/\{\{decision_maker_title\}\}/g, recipientTitle || "")
      .replace(/\{\{your_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{creator_name\}\}/g, profile?.full_name || "Creator")
      .replace(/\{\{category\}\}/g, brandCategory || "content creation");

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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Review Your Email Before Sending
          </DialogTitle>
          <DialogDescription>
            Review the full email content below before sending to {brandName}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="space-y-4 px-1 py-2">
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

            {/* Email Preview */}
            <div className="border rounded-lg overflow-hidden">
              {/* Subject Line */}
              <div className="bg-muted/50 p-3 border-b">
                <p className="text-xs text-muted-foreground mb-1">Subject:</p>
                <p className="font-medium text-sm break-words">
                  {getPreviewContent(subject)}
                </p>
              </div>

              {/* Email Body */}
              <div className="p-4 space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Email Body:</p>
                  <div className="text-sm whitespace-pre-wrap leading-relaxed bg-background p-3 rounded border">
                    {renderContentWithLinks(getPreviewContent(body))}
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

            {/* Portfolio Link Info */}
            {includePortfolio && portfolioUrl && (
              <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                <Link className="h-4 w-4 text-primary shrink-0" />
                <a 
                  href={portfolioUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline truncate"
                >
                  {portfolioUrl}
                </a>
                <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
              </div>
            )}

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
                        {getPreviewContent(seq.subject)}
                      </p>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {renderContentWithLinks(getPreviewContent(seq.body))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Confirmation Checkbox & Actions */}
        <div className="shrink-0 space-y-4 pt-4 border-t">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
            <Checkbox
              id="confirm-review-direct"
              checked={confirmed}
              onCheckedChange={(checked) => setConfirmed(checked === true)}
              className="mt-0.5"
            />
            <Label
              htmlFor="confirm-review-direct"
              className="text-sm cursor-pointer leading-relaxed"
            >
              I have reviewed this email and confirm it's ready to send to{" "}
              <strong>{recipientName || brandName}</strong>.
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
                  Send Pitch
                </>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DirectPitchPreviewConfirmation;
