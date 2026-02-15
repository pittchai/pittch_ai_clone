import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { User, Building2, Mail, Reply, Clock, AlertCircle, Check, Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ReplyComposer } from "./ReplyComposer";
import { ReportInvalidEmailDialog } from "./ReportInvalidEmailDialog";
interface ThreadMessage {
  id: string;
  type: 'sent' | 'reply';
  subject: string;
  body: string;
  snippet?: string | null;
  timestamp: string;
  from_email?: string | null;
  classification?: string | null;
}

interface EmailThreadViewProps {
  brandId: string;
  campaignId: string;
  brandName: string;
  recipientEmail?: string;
  className?: string;
}

export function EmailThreadView({ brandId, campaignId, brandName, recipientEmail, className }: EmailThreadViewProps) {
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [latestSequenceId, setLatestSequenceId] = useState<string | null>(null);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [refundStatus, setRefundStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchThread();
    if (recipientEmail) {
      checkRefundStatus();
    }
  }, [brandId, campaignId, recipientEmail]);

  const checkRefundStatus = async () => {
    if (!recipientEmail) return;
    
    try {
      const { data } = await supabase
        .from("email_credit_refund_requests")
        .select("status")
        .eq("email", recipientEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (data) {
        setRefundStatus(data.status);
      }
    } catch (err) {
      console.error("Error checking refund status:", err);
    }
  };

  const fetchThread = async () => {
    setLoading(true);
    setError(null);

    try {
      // Fetch ALL sent emails for this brand+campaign combination
      const { data: sequences, error: seqError } = await supabase
        .from("email_sequences")
        .select("id, subject, body, sent_at")
        .eq("brand_id", brandId)
        .eq("campaign_id", campaignId)
        .not("sent_at", "is", null)
        .order("sent_at", { ascending: true });

      if (seqError) throw seqError;
      if (!sequences || sequences.length === 0) {
        setError("No emails found");
        setLoading(false);
        return;
      }

      // Store the most recent sequence ID for the reply composer
      const mostRecentSequence = sequences[sequences.length - 1];
      setLatestSequenceId(mostRecentSequence.id);

      const threadMessages: ThreadMessage[] = [];

      // Add all sent emails
      sequences.forEach(seq => {
        threadMessages.push({
          id: seq.id,
          type: 'sent',
          subject: seq.subject,
          body: seq.body,
          timestamp: seq.sent_at!,
        });
      });

      // Fetch ALL replies for ALL sequences in this thread
      const sequenceIds = sequences.map(s => s.id);
      const { data: replies, error: repliesError } = await supabase
        .from("email_replies")
        .select("id, email_sequence_id, snippet, from_email, received_at, classification")
        .in("email_sequence_id", sequenceIds)
        .order("received_at", { ascending: true });

      if (repliesError) throw repliesError;

      // Add replies to the thread
      if (replies) {
        replies.forEach(reply => {
          // Find the parent sequence to get the subject
          const parentSeq = sequences.find(s => s.id === reply.email_sequence_id);
          threadMessages.push({
            id: reply.id,
            type: 'reply',
            subject: 'Re: ' + (parentSeq?.subject || 'Your email'),
            body: reply.snippet || 'No preview available',
            snippet: reply.snippet,
            timestamp: reply.received_at,
            from_email: reply.from_email,
            classification: reply.classification,
          });
        });
      }

      // Sort by timestamp
      threadMessages.sort((a, b) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );

      setMessages(threadMessages);
    } catch (err) {
      console.error("Error fetching thread:", err);
      setError("Failed to load conversation");
    } finally {
      setLoading(false);
    }
  };

  const getClassificationBadge = (classification: string | null | undefined) => {
    if (!classification) return null;
    
    const config: Record<string, { label: string; className: string; icon: React.ElementType }> = {
      interested: {
        label: 'Interested',
        className: 'bg-green-100 text-green-800',
        icon: Check,
      },
      not_interested: {
        label: 'Not Interested',
        className: 'bg-red-100 text-red-800',
        icon: AlertCircle,
      },
      auto_reply: {
        label: 'Auto-Reply',
        className: 'bg-amber-100 text-amber-800',
        icon: Clock,
      },
      bounced: {
        label: 'Bounced',
        className: 'bg-red-100 text-red-800',
        icon: AlertCircle,
      },
    };

    const conf = config[classification] || { label: classification, className: 'bg-muted text-muted-foreground', icon: Mail };
    const Icon = conf.icon;

    return (
      <Badge variant="secondary" className={cn("text-xs flex items-center gap-1", conf.className)}>
        <Icon className="h-3 w-3" />
        {conf.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className={cn("space-y-4", className)}>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("p-4 text-center text-muted-foreground", className)}>
        {error}
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className={cn("p-4 text-center text-muted-foreground", className)}>
        No messages in this thread
      </div>
    );
  }

  const originalSubject = messages.length > 0 ? messages[0].subject : undefined;

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="max-h-[45vh] overflow-y-auto">
        <div className="space-y-4 pr-2">
          {messages.map((message, index) => (
            <div
              key={message.id}
              className={cn(
                "rounded-lg border p-4",
                message.type === 'sent' 
                  ? "bg-primary/5 border-primary/20 ml-4" 
                  : "bg-muted/50 border-border mr-4"
              )}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "flex items-center justify-center w-8 h-8 rounded-full",
                    message.type === 'sent' 
                      ? "bg-primary/10 text-primary" 
                      : "bg-muted text-muted-foreground"
                  )}>
                    {message.type === 'sent' ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Building2 className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <div className="font-medium text-sm text-foreground">
                      {message.type === 'sent' ? 'You' : brandName}
                    </div>
                    {message.from_email && (
                      <div className="text-xs text-muted-foreground">
                        {message.from_email}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {message.type === 'reply' && getClassificationBadge(message.classification)}
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {format(new Date(message.timestamp), "MMM d, h:mm a")}
                  </span>
                </div>
              </div>

              {/* Subject (only show on first message or if subject changed) */}
              {index === 0 && (
                <div className="text-sm font-medium text-foreground mb-2">
                  {message.subject}
                </div>
              )}

              {/* Body */}
              <div className={cn(
                "text-sm whitespace-pre-wrap",
                message.type === 'sent' ? "text-foreground" : "text-foreground/90"
              )}>
                {message.body}
              </div>

              {/* Type indicator */}
              <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                {message.type === 'sent' ? (
                  <>
                    <Mail className="h-3 w-3" />
                    <span>Sent</span>
                  </>
                ) : (
                  <>
                    <Reply className="h-3 w-3" />
                    <span>Reply</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Separator className="my-4" />

      {/* Report Invalid Contact & Reply Section */}
      <div className="space-y-4">
        {/* Report Button - only show if we have email and sequence */}
        {latestSequenceId && recipientEmail && refundStatus !== 'approved' && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {refundStatus === 'pending' ? (
                <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                  <Clock className="h-3 w-3 mr-1" />
                  Refund Pending
                </Badge>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setReportDialogOpen(true)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Flag className="h-4 w-4 mr-2" />
                  Report Invalid Contact
                </Button>
              )}
            </div>
          </div>
        )}

        {refundStatus === 'approved' && (
          <Badge variant="secondary" className="bg-green-100 text-green-800">
            <Check className="h-3 w-3 mr-1" />
            Credit Refunded
          </Badge>
        )}

        {/* Reply Composer */}
        {latestSequenceId && (
          <ReplyComposer 
            emailSequenceId={latestSequenceId}
            brandName={brandName}
            originalSubject={originalSubject}
            onReplySent={fetchThread}
          />
        )}
      </div>

      {/* Report Dialog */}
      {latestSequenceId && recipientEmail && (
        <ReportInvalidEmailDialog
          open={reportDialogOpen}
          onOpenChange={setReportDialogOpen}
          emailSequenceId={latestSequenceId}
          email={recipientEmail}
          brandName={brandName}
          onSuccess={() => {
            setRefundStatus('pending');
          }}
        />
      )}
    </div>
  );
}
