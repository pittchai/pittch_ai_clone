import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mail, Eye, MessageSquare, ArrowLeft, Calendar, Clock, ExternalLink, AlertCircle, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { EmailStatusBadge, type EmailReplyStatus } from "@/components/campaign/EmailStatusBadge";
import { EmailThreadView } from "@/components/email/EmailThreadView";
import { ReportInvalidEmailDialog } from "@/components/email/ReportInvalidEmailDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface EmailData {
  id: string;
  subject: string;
  body: string;
  sent_at: string | null;
  opened_at: string | null;
  replied_at: string | null;
  reply_status: EmailReplyStatus;
  brand_id: string;
  brand_name: string;
  brand_email: string;
  campaign_name: string;
  campaign_id: string;
  snippet?: string | null;
  refundStatus?: string | null;
}

const Emails = () => {
  const navigate = useNavigate();
  const [emails, setEmails] = useState<EmailData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmail, setSelectedEmail] = useState<EmailData | null>(null);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [emailToReport, setEmailToReport] = useState<EmailData | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    opened: 0,
    replied: 0,
    autoReplies: 0,
    bounced: 0,
  });

  useEffect(() => {
    fetchEmails();
  }, []);

  const fetchEmails = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Fetch email sequences with brand and campaign info
    const { data: sequences } = await supabase
      .from("email_sequences")
      .select(`
        id,
        subject,
        body,
        sent_at,
        opened_at,
        replied_at,
        reply_status,
        campaign_id,
        brand_id
      `)
      .not("sent_at", "is", null)
      .order("sent_at", { ascending: false });

    // Also fetch any reply snippets
    const { data: replies } = await supabase
      .from("email_replies")
      .select("email_sequence_id, snippet, classification")
      .in("email_sequence_id", sequences?.map(s => s.id) || []);

    if (!sequences || sequences.length === 0) {
      setEmails([]);
      setLoading(false);
      return;
    }

    // Fetch related brands and campaigns
    const brandIds = [...new Set(sequences.map(s => s.brand_id))];
    const campaignIds = [...new Set(sequences.map(s => s.campaign_id))];

    const [brandsResult, campaignsResult, refundRequestsResult] = await Promise.all([
      supabase.from("brands").select("id, name, decision_maker_email").in("id", brandIds),
      supabase.from("campaigns").select("id, name, user_id").in("id", campaignIds).eq("user_id", user.id),
      supabase.from("email_credit_refund_requests").select("email_sequence_id, status").eq("user_id", user.id)
    ]);

    const brandsMap = new Map(brandsResult.data?.map(b => [b.id, { name: b.name, email: b.decision_maker_email }]) || []);
    const campaignsMap = new Map(campaignsResult.data?.map(c => [c.id, c.name]) || []);
    const userCampaignIds = new Set(campaignsResult.data?.map(c => c.id) || []);
    const refundStatusMap = new Map(refundRequestsResult.data?.map(r => [r.email_sequence_id, r.status]) || []);
    
    // Map reply snippets
    const repliesMap = new Map(replies?.map(r => [r.email_sequence_id, r]) || []);

    // Filter to only user's campaigns and map data
    const emailData: EmailData[] = sequences
      .filter(s => userCampaignIds.has(s.campaign_id))
      .map(s => {
        const reply = repliesMap.get(s.id);
        const brandInfo = brandsMap.get(s.brand_id);
        return {
          id: s.id,
          subject: s.subject,
          body: s.body,
          sent_at: s.sent_at,
          opened_at: s.opened_at,
          replied_at: s.replied_at,
          reply_status: (s.reply_status as EmailReplyStatus) || 'sent',
          brand_id: s.brand_id,
          brand_name: brandInfo?.name || "Unknown Brand",
          brand_email: brandInfo?.email || "Unknown",
          campaign_name: campaignsMap.get(s.campaign_id) || "Unknown Campaign",
          campaign_id: s.campaign_id,
          snippet: reply?.snippet || null,
          refundStatus: refundStatusMap.get(s.id) || null,
        };
      });

    // Calculate stats using reply_status
    const opened = emailData.filter(e => e.opened_at).length;
    const replied = emailData.filter(e => e.reply_status === 'replied').length;
    const autoReplies = emailData.filter(e => e.reply_status === 'auto_reply').length;
    const bounced = emailData.filter(e => e.reply_status === 'bounced').length;

    setStats({
      total: emailData.length,
      opened,
      replied,
      autoReplies,
      bounced,
    });

    setEmails(emailData);
    setLoading(false);
  };

  // Old status logic - kept for backwards compatibility but now uses reply_status
  const getStatus = (email: EmailData) => {
    // Use the new reply_status if available
    if (email.reply_status === 'bounced') return { label: "Bounced", className: "bg-red-50 text-red-600 border-0" };
    if (email.reply_status === 'auto_reply') return { label: "Auto-Reply", className: "bg-amber-50 text-amber-600 border-0" };
    if (email.reply_status === 'replied' || email.replied_at) return { label: "Replied", className: "bg-green-50 text-green-600 border-0" };
    if (email.opened_at) return { label: "Opened", className: "bg-blue-50 text-blue-600 border-0" };
    return { label: "Sent", className: "bg-gray-100 text-gray-600 border-0" };
  };

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 sm:mb-2">
              <Button
                variant="ghost"
                size="sm"
                className="p-1 h-auto"
                onClick={() => navigate("/brands")}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Emails Sent</h1>
            </div>
            <p className="text-sm sm:text-base text-gray-600">Track all your outreach emails</p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <Card className="p-3 sm:p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <Mail className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
              <span className="text-xs sm:text-sm text-gray-600">Total Sent</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-gray-900">{stats.total}</div>
          </Card>

          <Card className="p-3 sm:p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <Eye className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
              <span className="text-xs sm:text-sm text-gray-600">Opened</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-gray-900">
              {stats.total > 0 ? Math.round((stats.opened / stats.total) * 100) : 0}%
            </div>
          </Card>

          <Card className="p-3 sm:p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-red-500" />
              <span className="text-xs sm:text-sm text-gray-600">Bounced</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-gray-900">{stats.bounced}</div>
          </Card>
        </div>

        {/* Emails List */}
        <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading emails...</div>
          ) : emails.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {emails.map((email) => {
                return (
                  <div
                    key={email.id}
                    className="p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => setSelectedEmail(email)}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-gray-900 truncate">{email.brand_name}</div>
                        <div className="text-sm text-gray-600 truncate">{email.subject}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          {email.campaign_name} • {email.sent_at ? format(new Date(email.sent_at), "MMM d, yyyy") : "N/A"}
                        </div>
                        {email.snippet && (email.reply_status === 'replied' || email.reply_status === 'auto_reply') && (
                          <div className="text-xs text-gray-500 mt-1 italic truncate">
                            "{email.snippet}"
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {email.reply_status === 'bounced' && (
                          email.refundStatus === 'approved' ? (
                            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 shrink-0">
                              Credit Refunded
                            </Badge>
                          ) : email.refundStatus === 'pending' ? (
                            <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 shrink-0">
                              Refund Pending
                            </Badge>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 border-red-200 hover:bg-red-50 shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEmailToReport(email);
                                setReportDialogOpen(true);
                              }}
                            >
                              <Flag className="h-3 w-3 mr-1" />
                              Report
                            </Button>
                          )
                        )}
                        <EmailStatusBadge status={email.reply_status} snippet={email.snippet} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center">
              <Mail className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No emails sent yet</h3>
              <p className="text-sm text-gray-600 mb-4">Create a campaign and send pitches to brands</p>
              <Button
                className="bg-gray-900 hover:bg-gray-800 text-white rounded-full"
                onClick={() => navigate("/campaigns")}
              >
                Go to Campaigns
              </Button>
            </div>
          )}
        </Card>

        {/* Email Detail Dialog */}
        <Dialog open={!!selectedEmail} onOpenChange={() => setSelectedEmail(null)}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            {selectedEmail && (
              <>
                <DialogHeader>
                  <div className="flex items-center justify-between gap-4">
                    <DialogTitle className="text-xl font-bold text-gray-900">
                      Conversation with {selectedEmail.brand_name}
                    </DialogTitle>
                    <Badge className={getStatus(selectedEmail).className}>
                      {getStatus(selectedEmail).label}
                    </Badge>
                  </div>
                </DialogHeader>

                <Tabs defaultValue="thread" className="mt-4">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="thread" className="gap-2">
                      <MessageSquare className="h-4 w-4" />
                      Thread
                    </TabsTrigger>
                    <TabsTrigger value="details" className="gap-2">
                      <Mail className="h-4 w-4" />
                      Details
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="thread" className="mt-4">
                    <EmailThreadView 
                      brandId={selectedEmail.brand_id}
                      campaignId={selectedEmail.campaign_id}
                      brandName={selectedEmail.brand_name}
                    />
                  </TabsContent>

                  <TabsContent value="details" className="mt-4 space-y-4">
                    {/* Subject */}
                    <div>
                      <div className="text-sm font-medium text-gray-500 mb-1">Subject</div>
                      <div className="text-gray-900 font-medium">{selectedEmail.subject}</div>
                    </div>

                    <Separator />

                    {/* Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <div>
                          <span className="text-gray-500">Sent: </span>
                          <span className="text-gray-900">
                            {selectedEmail.sent_at
                              ? format(new Date(selectedEmail.sent_at), "MMM d, yyyy 'at' h:mm a")
                              : "N/A"}
                          </span>
                        </div>
                      </div>

                      {selectedEmail.opened_at && (
                        <div className="flex items-center gap-2 text-sm">
                          <Eye className="h-4 w-4 text-blue-500" />
                          <div>
                            <span className="text-gray-500">Opened: </span>
                            <span className="text-gray-900">
                              {format(new Date(selectedEmail.opened_at), "MMM d, yyyy 'at' h:mm a")}
                            </span>
                          </div>
                        </div>
                      )}

                      {selectedEmail.replied_at && (
                        <div className="flex items-center gap-2 text-sm">
                          <MessageSquare className="h-4 w-4 text-green-500" />
                          <div>
                            <span className="text-gray-500">Replied: </span>
                            <span className="text-gray-900">
                              {format(new Date(selectedEmail.replied_at), "MMM d, yyyy 'at' h:mm a")}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <Separator />

                    {/* Email Body */}
                    <div>
                      <div className="text-sm font-medium text-gray-500 mb-2">Original Email</div>
                      <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap">
                        {selectedEmail.body}
                      </div>
                    </div>

                    {/* Reply snippet if exists */}
                    {selectedEmail.snippet && (selectedEmail.reply_status === 'replied' || selectedEmail.reply_status === 'auto_reply') && (
                      <>
                        <Separator />
                        <div>
                          <div className="text-sm font-medium text-gray-500 mb-2">Latest Reply</div>
                          <div className="bg-green-50 rounded-lg p-4 text-sm text-gray-700 italic">
                            "{selectedEmail.snippet}"
                          </div>
                        </div>
                      </>
                    )}
                  </TabsContent>
                </Tabs>

                <Separator className="mt-4" />

                {/* Footer Actions */}
                <div className="flex items-center justify-between pt-2">
                  <div className="text-sm text-gray-500">
                    Campaign: <span className="font-medium text-gray-700">{selectedEmail.campaign_name}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedEmail(null);
                      navigate(`/campaigns/${selectedEmail.campaign_id}`);
                    }}
                    className="gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    View Campaign
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Report Invalid Email Dialog */}
        {emailToReport && (
          <ReportInvalidEmailDialog
            open={reportDialogOpen}
            onOpenChange={(open) => {
              setReportDialogOpen(open);
              if (!open) setEmailToReport(null);
            }}
            emailSequenceId={emailToReport.id}
            email={emailToReport.brand_email}
            brandName={emailToReport.brand_name}
            onSuccess={fetchEmails}
          />
        )}
      </div>
    </DashboardLayout>
  );
};

export default Emails;
