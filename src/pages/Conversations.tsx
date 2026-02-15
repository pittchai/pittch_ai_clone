import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  MessageSquare, Mail, Clock, Search, X, Calendar, 
  Check, AlertCircle, ExternalLink, Filter, Circle
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { format, formatDistanceToNow } from "date-fns";
import { EmailThreadView } from "@/components/email/EmailThreadView";
import { EmailStatusBadge, type EmailReplyStatus } from "@/components/campaign/EmailStatusBadge";
import { toast } from "sonner";
import { useUnreadReplies } from "@/hooks/useUnreadReplies";
import { cn } from "@/lib/utils";
import { ReportInvalidEmailDialog } from "@/components/email/ReportInvalidEmailDialog";

interface ConversationThread {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_logo_url?: string | null;
  brand_website?: string | null;
  campaign_id: string | null;
  campaign_name: string;
  subject: string;
  last_activity: string;
  reply_status: EmailReplyStatus;
  emails_count: number;
  replies_count: number;
  has_scheduled: boolean;
  recipient_email?: string;
  unread_reply_ids?: string[];
}

interface ScheduledEmail {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_logo_url?: string | null;
  brand_website?: string | null;
  campaign_id: string | null;
  campaign_name: string;
  subject: string;
  scheduled_at: string;
  sequence_step: number;
}

const Conversations = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCampaign = searchParams.get("campaign") || "all";
  const initialStatus = searchParams.get("status") || "all";
  
  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [scheduledEmails, setScheduledEmails] = useState<ScheduledEmail[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedThread, setSelectedThread] = useState<ConversationThread | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCampaign, setFilterCampaign] = useState(initialCampaign);
  const [filterStatus, setFilterStatus] = useState(initialStatus);
  
  const { unreadReplyIds, markAsRead, isUnread } = useUnreadReplies();
  
  const [stats, setStats] = useState({
    total: 0,
    replied: 0,
    pending: 0,
    scheduled: 0,
  });

  // Report invalid email state
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportingThread, setReportingThread] = useState<{
    emailSequenceId: string;
    email: string;
    brandName: string;
  } | null>(null);
  const [refundStatuses, setRefundStatuses] = useState<Map<string, string>>(new Map());

  // Mark replies as read when opening a thread
  const handleOpenThread = useCallback((thread: ConversationThread) => {
    setSelectedThread(thread);
    // Mark all unread replies in this thread as read
    if (thread.unread_reply_ids && thread.unread_reply_ids.length > 0) {
      markAsRead(thread.unread_reply_ids);
    }
  }, [markAsRead]);

  // Fetch refund request statuses
  const fetchRefundStatuses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    const { data } = await supabase
      .from("email_credit_refund_requests")
      .select("email_sequence_id, status")
      .eq("user_id", user.id);
    
    if (data) {
      const statusMap = new Map<string, string>();
      data.forEach(r => {
        if (r.email_sequence_id) {
          statusMap.set(r.email_sequence_id, r.status);
        }
      });
      setRefundStatuses(statusMap);
    }
  };

  // Handle opening report dialog
  const handleOpenReportDialog = (thread: ConversationThread, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setReportingThread({
      emailSequenceId: thread.id,
      email: thread.recipient_email || "",
      brandName: thread.brand_name,
    });
    setReportDialogOpen(true);
  };

  const handleReportSuccess = () => {
    fetchRefundStatuses();
  };

  useEffect(() => {
    fetchData();
    fetchRefundStatuses();

    // Polling fallback: refresh every 60 seconds in case realtime misses events
    const pollingInterval = setInterval(() => {
      fetchData();
    }, 60000);

    // Set up real-time subscriptions
    const setupRealtimeSubscriptions = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Subscribe to email_replies changes
      const repliesChannel = supabase
        .channel('conversations-replies')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'email_replies',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('New reply detected:', payload);
            fetchData(); // Refresh data when replies change
          }
        )
        .subscribe();

      // Subscribe to email_sequences changes
      const sequencesChannel = supabase
        .channel('conversations-sequences')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'email_sequences',
          },
          (payload) => {
            console.log('Email sequence updated:', payload);
            fetchData(); // Refresh data when sequences change
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(repliesChannel);
        supabase.removeChannel(sequencesChannel);
      };
    };

    const cleanupPromise = setupRealtimeSubscriptions();

    return () => {
      clearInterval(pollingInterval);
      cleanupPromise.then(cleanup => cleanup?.());
    };
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      // Fetch campaigns
      const { data: campaignsData } = await supabase
        .from("campaigns")
        .select("id, name, category")
        .eq("user_id", user.id);
      if (campaignsData) setCampaigns(campaignsData);

      const campaignIds = campaignsData?.map(c => c.id) || [];

      // Fetch all email sequences for user's campaigns AND direct pitches (campaign_id is null)
      // First get campaign sequences
      let allSequences: any[] = [];
      
      if (campaignIds.length > 0) {
        const { data: campaignSequences } = await supabase
          .from("email_sequences")
          .select("id, brand_id, campaign_id, subject, sent_at, scheduled_at, reply_status, sequence_step")
          .in("campaign_id", campaignIds)
          .order("sent_at", { ascending: false });
        allSequences = campaignSequences || [];
      }
      
      // Fetch direct pitch sequences (campaign_id is null) for this user
      // We need to join via brands to get only this user's direct pitches
      const { data: directPitchSequences } = await supabase
        .from("email_sequences")
        .select(`
          id, brand_id, campaign_id, subject, sent_at, scheduled_at, reply_status, sequence_step,
          brands!inner(user_id)
        `)
        .is("campaign_id", null)
        .eq("brands.user_id", user.id)
        .order("sent_at", { ascending: false });
      
      if (directPitchSequences) {
        // Map to same shape as campaign sequences
        const mappedDirectPitches = directPitchSequences.map(seq => ({
          id: seq.id,
          brand_id: seq.brand_id,
          campaign_id: seq.campaign_id,
          subject: seq.subject,
          sent_at: seq.sent_at,
          scheduled_at: seq.scheduled_at,
          reply_status: seq.reply_status,
          sequence_step: seq.sequence_step,
        }));
        allSequences = [...allSequences, ...mappedDirectPitches];
      }

      const sequences = allSequences;
      
      if (sequences.length === 0) {
        setLoading(false);
        return;
      }

      // Fetch brands
      const brandIds = [...new Set(sequences?.map(s => s.brand_id) || [])];
      const { data: brands } = await supabase
        .from("brands")
        .select("id, name, decision_maker_email, logo_url, website")
        .in("id", brandIds);
      const brandsMap = new Map(brands?.map(b => [b.id, b]) || []);
      const campaignsMap = new Map(campaignsData?.map(c => [c.id, c]) || []);

      // Fetch replies with their IDs for unread tracking
      const { data: replies } = await supabase
        .from("email_replies")
        .select("id, email_sequence_id, brand_id")
        .in("email_sequence_id", sequences?.map(s => s.id) || []);
      
      const repliesCount = new Map<string, number>();
      const repliesByBrandCampaign = new Map<string, string[]>();
      
      replies?.forEach(r => {
        repliesCount.set(r.email_sequence_id!, (repliesCount.get(r.email_sequence_id!) || 0) + 1);
        // Map replies to brand-campaign key for unread tracking
        const seq = sequences?.find(s => s.id === r.email_sequence_id);
        if (seq) {
          const key = `${seq.brand_id}-${seq.campaign_id || 'direct'}`;
          if (!repliesByBrandCampaign.has(key)) {
            repliesByBrandCampaign.set(key, []);
          }
          repliesByBrandCampaign.get(key)!.push(r.id);
        }
      });

      // Group by brand to create threads
      const threadsByBrand = new Map<string, ConversationThread>();
      const scheduledList: ScheduledEmail[] = [];

      sequences?.forEach(seq => {
        const brand = brandsMap.get(seq.brand_id);
        const campaign = seq.campaign_id ? campaignsMap.get(seq.campaign_id) : null;
        if (!brand) return;
        
        // For direct pitches (no campaign), we still want to show them
        const isDirectPitch = !seq.campaign_id;
        const campaignName = campaign ? (campaign.name || campaign.category) : "Direct Pitch";

        // Handle scheduled (not yet sent)
        if (seq.scheduled_at && !seq.sent_at) {
          scheduledList.push({
            id: seq.id,
            brand_id: seq.brand_id,
            brand_name: brand.name,
            brand_logo_url: brand.logo_url,
            brand_website: brand.website,
            campaign_id: seq.campaign_id,
            campaign_name: campaignName,
            subject: seq.subject,
            scheduled_at: seq.scheduled_at,
            sequence_step: seq.sequence_step,
          });
        }

        // Only include sent emails in threads
        if (!seq.sent_at) return;

        const key = `${seq.brand_id}-${seq.campaign_id || 'direct'}`;
        const existing = threadsByBrand.get(key);
        const replyCount = repliesCount.get(seq.id) || 0;

        if (!existing) {
          const threadReplyIds = repliesByBrandCampaign.get(key) || [];
          threadsByBrand.set(key, {
            id: seq.id,
            brand_id: seq.brand_id,
            brand_name: brand.name,
            brand_logo_url: brand.logo_url,
            brand_website: brand.website,
            campaign_id: seq.campaign_id,
            campaign_name: campaignName,
            subject: seq.subject,
            last_activity: seq.sent_at,
            reply_status: (seq.reply_status as EmailReplyStatus) || 'sent',
            emails_count: 1,
            replies_count: replyCount,
            has_scheduled: scheduledList.some(s => s.brand_id === seq.brand_id && s.campaign_id === seq.campaign_id),
            recipient_email: brand.decision_maker_email,
            unread_reply_ids: threadReplyIds,
          });
        } else {
          existing.emails_count++;
          existing.replies_count += replyCount;
          // Update to most recent status if replied
          if (seq.reply_status === 'replied' || seq.reply_status === 'auto_reply') {
            existing.reply_status = seq.reply_status as EmailReplyStatus;
          }
          if (new Date(seq.sent_at) > new Date(existing.last_activity)) {
            existing.last_activity = seq.sent_at;
          }
        }
      });

      const threadsList = Array.from(threadsByBrand.values())
        .sort((a, b) => new Date(b.last_activity).getTime() - new Date(a.last_activity).getTime());

      setThreads(threadsList);
      setScheduledEmails(scheduledList.sort((a, b) => 
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      ));

      // Calculate stats
      const replied = threadsList.filter(t => t.reply_status === 'replied').length;
      setStats({
        total: threadsList.length,
        replied,
        pending: threadsList.length - replied,
        scheduled: scheduledList.length,
      });

    } catch (error) {
      console.error("Error fetching conversations:", error);
      toast.error("Failed to load conversations");
    } finally {
      setLoading(false);
    }
  };

  const cancelScheduledEmail = async (emailId: string) => {
    try {
      const { error } = await supabase
        .from("email_sequences")
        .delete()
        .eq("id", emailId);

      if (error) throw error;
      toast.success("Scheduled email cancelled");
      fetchData();
    } catch (error) {
      console.error("Error cancelling email:", error);
      toast.error("Failed to cancel scheduled email");
    }
  };

  // Filter threads
  const filteredThreads = threads.filter(thread => {
    // Campaign filter: "all" shows everything, specific campaign filters by ID, direct pitches have null campaign_id
    if (filterCampaign !== "all") {
      if (filterCampaign === "direct" && thread.campaign_id !== null) return false;
      if (filterCampaign !== "direct" && thread.campaign_id !== filterCampaign) return false;
    }
    if (filterStatus !== "all") {
      if (filterStatus === "replied" && thread.reply_status !== "replied") return false;
      if (filterStatus === "pending" && thread.reply_status === "replied") return false;
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!thread.brand_name.toLowerCase().includes(query) && 
          !thread.subject.toLowerCase().includes(query)) {
        return false;
      }
    }
    return true;
  });

  const filteredScheduled = scheduledEmails.filter(email => {
    if (filterCampaign !== "all") {
      if (filterCampaign === "direct" && email.campaign_id !== null) return false;
      if (filterCampaign !== "direct" && email.campaign_id !== filterCampaign) return false;
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!email.brand_name.toLowerCase().includes(query) && 
          !email.subject.toLowerCase().includes(query)) {
        return false;
      }
    }
    return true;
  });

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Conversations</h1>
            <p className="text-sm text-muted-foreground">
              Manage all your email threads and scheduled follow-ups
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-1">
              <MessageSquare className="h-4 w-4 text-primary" />
              <span className="text-xs sm:text-sm text-muted-foreground">Total Threads</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold">{stats.total}</div>
          </Card>
          <Card className="p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-1">
              <Check className="h-4 w-4 text-green-500" />
              <span className="text-xs sm:text-sm text-muted-foreground">Replied</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-green-600">{stats.replied}</div>
          </Card>
          <Card className="p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-1">
              <Mail className="h-4 w-4 text-blue-500" />
              <span className="text-xs sm:text-sm text-muted-foreground">Pending</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold">{stats.pending}</div>
          </Card>
          <Card className="p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-4 w-4 text-amber-500" />
              <span className="text-xs sm:text-sm text-muted-foreground">Scheduled</span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-amber-600">{stats.scheduled}</div>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by brand or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 min-h-[44px]"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:overflow-visible scrollbar-hide">
            <Select value={filterCampaign} onValueChange={setFilterCampaign}>
              <SelectTrigger className="min-w-[140px] sm:w-48 shrink-0 min-h-[44px]">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
                <SelectValue placeholder="All Campaigns" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Conversations</SelectItem>
                <SelectItem value="direct">Direct Pitches</SelectItem>
                {campaigns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name || c.category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="min-w-[120px] sm:w-40 shrink-0 min-h-[44px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="replied">Replied</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="threads" className="w-full">
          <TabsList>
            <TabsTrigger value="threads" className="gap-2">
              <MessageSquare className="h-4 w-4" />
              Threads ({filteredThreads.length})
            </TabsTrigger>
            <TabsTrigger value="scheduled" className="gap-2">
              <Clock className="h-4 w-4" />
              Scheduled ({filteredScheduled.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="threads" className="mt-4 pb-20 md:pb-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <Card key={i} className="p-4 animate-pulse min-h-[80px]">
                    <div className="h-5 bg-muted rounded w-1/3 mb-2" />
                    <div className="h-4 bg-muted rounded w-1/2" />
                  </Card>
                ))}
              </div>
            ) : filteredThreads.length > 0 ? (
              <div className="space-y-2">
                {filteredThreads.map((thread) => {
                  const unreadInThread = (thread.unread_reply_ids || []).filter(id => unreadReplyIds.has(id)).length;
                  const hasUnread = unreadInThread > 0;
                  
                  return (
                    <Card 
                      key={`${thread.brand_id}-${thread.campaign_id}`}
                      className={cn(
                        "p-4 hover:bg-muted/50 cursor-pointer transition-colors relative min-h-[80px] touch-manipulation",
                        hasUnread && "border-primary/50 bg-primary/5"
                      )}
                      onClick={() => handleOpenThread(thread)}
                    >
                      {hasUnread && (
                        <div className="absolute top-3 right-3 flex items-center gap-1.5">
                          <Circle className="h-2.5 w-2.5 fill-primary text-primary animate-pulse" />
                          <span className="text-xs font-medium text-primary">{unreadInThread} new</span>
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2 sm:gap-3">
                        <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                          <BrandLogo
                            name={thread.brand_name}
                            logoUrl={thread.brand_logo_url}
                            website={thread.brand_website}
                            size="sm"
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className={cn(
                                "font-semibold text-foreground truncate max-w-[120px] sm:max-w-none",
                                hasUnread && "font-bold"
                              )}>{thread.brand_name}</h3>
                              <EmailStatusBadge status={thread.reply_status} />
                            </div>
                            <p className={cn(
                              "text-sm text-muted-foreground truncate",
                              hasUnread && "text-foreground font-medium"
                            )}>{thread.subject}</p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                              <span className="truncate max-w-[100px] sm:max-w-none">{thread.campaign_name}</span>
                              <span className="hidden sm:inline">•</span>
                              <span className="whitespace-nowrap">{thread.emails_count} email{thread.emails_count > 1 ? 's' : ''}</span>
                              {thread.replies_count > 0 && (
                                <>
                                  <span className="hidden sm:inline">•</span>
                                  <span className="text-green-600 whitespace-nowrap">{thread.replies_count} repl{thread.replies_count > 1 ? 'ies' : 'y'}</span>
                                </>
                              )}
                              {/* Report button / refund status for bounced emails */}
                              {thread.reply_status === 'bounced' && (
                                <>
                                  <span className="hidden sm:inline">•</span>
                                  {refundStatuses.get(thread.id) === 'approved' ? (
                                    <Badge variant="outline" className="text-xs text-green-600 border-green-300 bg-green-50">
                                      Credit Refunded
                                    </Badge>
                                  ) : refundStatuses.get(thread.id) === 'pending' ? (
                                    <Badge variant="outline" className="text-xs text-amber-600 border-amber-300 bg-amber-50">
                                      Refund Pending
                                    </Badge>
                                  ) : (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-5 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                                      onClick={(e) => handleOpenReportDialog(thread, e)}
                                    >
                                      <AlertCircle className="h-3 w-3 mr-1" />
                                      Report
                                    </Button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        {!hasUnread && (
                          <div className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                            {formatDistanceToNow(new Date(thread.last_activity), { addSuffix: true })}
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card className="p-12 text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No conversations yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Send pitches from your campaigns to start conversations
                </p>
                <Button onClick={() => navigate("/campaigns")}>
                  Go to Campaigns
                </Button>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="scheduled" className="mt-4">
            {filteredScheduled.length > 0 ? (
              <div className="space-y-2">
                {filteredScheduled.map((email) => (
                  <Card key={email.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <BrandLogo
                          name={email.brand_name}
                          logoUrl={email.brand_logo_url}
                          website={email.brand_website}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-foreground">{email.brand_name}</h3>
                            <Badge variant="outline" className="text-xs">
                              Step {email.sequence_step}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{email.subject}</p>
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>
                              Scheduled for {format(new Date(email.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => cancelScheduledEmail(email.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-12 text-center">
                <Clock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No scheduled emails</h3>
                <p className="text-sm text-muted-foreground">
                  Scheduled follow-ups will appear here
                </p>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Thread Dialog */}
        <Dialog open={!!selectedThread} onOpenChange={() => setSelectedThread(null)}>
          <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col p-0">
            {selectedThread && (
              <>
                <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <BrandLogo
                        name={selectedThread.brand_name}
                        logoUrl={selectedThread.brand_logo_url}
                        website={selectedThread.brand_website}
                        size="md"
                      />
                      <div>
                        <DialogTitle className="text-xl font-bold">
                          {selectedThread.brand_name}
                        </DialogTitle>
                        <p className="text-sm text-muted-foreground">
                          {selectedThread.campaign_name}
                        </p>
                      </div>
                    </div>
                    <EmailStatusBadge status={selectedThread.reply_status} />
                  </div>
                </DialogHeader>

                <div className="flex-1 min-h-0 overflow-y-auto px-6">
                  <EmailThreadView 
                    brandId={selectedThread.brand_id}
                    campaignId={selectedThread.campaign_id}
                    brandName={selectedThread.brand_name}
                    recipientEmail={selectedThread.recipient_email}
                  />
                </div>

                <div className="flex items-center justify-between px-6 py-4 border-t shrink-0">
                  <div className="text-sm text-muted-foreground">
                    Last activity: {format(new Date(selectedThread.last_activity), "MMM d, yyyy")}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Report button / refund status for bounced threads */}
                    {selectedThread.reply_status === 'bounced' && (
                      refundStatuses.get(selectedThread.id) === 'approved' ? (
                        <Badge variant="outline" className="text-xs text-green-600 border-green-300 bg-green-50">
                          Credit Refunded
                        </Badge>
                      ) : refundStatuses.get(selectedThread.id) === 'pending' ? (
                        <Badge variant="outline" className="text-xs text-amber-600 border-amber-300 bg-amber-50">
                          Refund Pending
                        </Badge>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2 text-destructive border-destructive/50 hover:bg-destructive/10"
                          onClick={() => handleOpenReportDialog(selectedThread)}
                        >
                          <AlertCircle className="h-4 w-4" />
                          Report Invalid
                        </Button>
                      )
                    )}
                    {selectedThread.campaign_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedThread(null);
                          navigate(`/campaigns/${selectedThread.campaign_id}`);
                        }}
                        className="gap-2"
                      >
                        <ExternalLink className="h-4 w-4" />
                        View Campaign
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Report Invalid Email Dialog */}
        <ReportInvalidEmailDialog
          open={reportDialogOpen}
          onOpenChange={setReportDialogOpen}
          emailSequenceId={reportingThread?.emailSequenceId || ""}
          email={reportingThread?.email || ""}
          brandName={reportingThread?.brandName || ""}
          onSuccess={handleReportSuccess}
        />
      </div>
    </DashboardLayout>
  );
};

export default Conversations;