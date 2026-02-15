import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  MessageSquare, Mail, Clock, Search, X, Calendar, 
  Check, Circle
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { format, formatDistanceToNow } from "date-fns";
import { EmailThreadView } from "@/components/email/EmailThreadView";
import { EmailStatusBadge, type EmailReplyStatus } from "@/components/campaign/EmailStatusBadge";
import { toast } from "sonner";
import { useUnreadReplies } from "@/hooks/useUnreadReplies";
import { cn } from "@/lib/utils";

interface ConversationThread {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_logo_url?: string | null;
  brand_website?: string | null;
  campaign_id: string;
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
  campaign_id: string;
  subject: string;
  scheduled_at: string;
  sequence_step: number;
}

interface CampaignConversationsProps {
  campaignId: string;
  onReplyMarked?: () => void;
}

const CampaignConversations = ({ campaignId, onReplyMarked }: CampaignConversationsProps) => {
  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [scheduledEmails, setScheduledEmails] = useState<ScheduledEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedThread, setSelectedThread] = useState<ConversationThread | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  
  const { unreadReplyIds, markAsRead, isUnread } = useUnreadReplies();
  
  const [stats, setStats] = useState({
    total: 0,
    replied: 0,
    pending: 0,
    scheduled: 0,
  });

  // Mark replies as read when opening a thread
  const handleOpenThread = useCallback((thread: ConversationThread) => {
    setSelectedThread(thread);
    // Mark all unread replies in this thread as read
    if (thread.unread_reply_ids && thread.unread_reply_ids.length > 0) {
      markAsRead(thread.unread_reply_ids);
    }
  }, [markAsRead]);

  useEffect(() => {
    fetchData();

    // Set up real-time subscriptions
    const setupRealtimeSubscriptions = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Subscribe to email_replies changes for this campaign
      const repliesChannel = supabase
        .channel(`campaign-conversations-replies-${campaignId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'email_replies',
            filter: `campaign_id=eq.${campaignId}`,
          },
          (payload) => {
            console.log('New reply detected:', payload);
            fetchData();
            onReplyMarked?.();
          }
        )
        .subscribe();

      // Subscribe to email_sequences changes for this campaign
      const sequencesChannel = supabase
        .channel(`campaign-conversations-sequences-${campaignId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'email_sequences',
            filter: `campaign_id=eq.${campaignId}`,
          },
          (payload) => {
            console.log('Email sequence updated:', payload);
            fetchData();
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
      cleanupPromise.then(cleanup => cleanup?.());
    };
  }, [campaignId]);

  const fetchData = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      // Fetch all email sequences for this campaign
      const { data: sequences } = await supabase
        .from("email_sequences")
        .select("id, brand_id, campaign_id, subject, sent_at, scheduled_at, reply_status, sequence_step")
        .eq("campaign_id", campaignId)
        .order("sent_at", { ascending: false });

      // Fetch brands
      const brandIds = [...new Set(sequences?.map(s => s.brand_id) || [])];
      if (brandIds.length === 0) {
        setLoading(false);
        return;
      }
      
      const { data: brands } = await supabase
        .from("brands")
        .select("id, name, decision_maker_email, logo_url, website")
        .in("id", brandIds);
      const brandsMap = new Map(brands?.map(b => [b.id, b]) || []);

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
          const key = `${seq.brand_id}-${seq.campaign_id}`;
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
        if (!brand) return;

        // Handle scheduled (not yet sent)
        if (seq.scheduled_at && !seq.sent_at) {
          scheduledList.push({
            id: seq.id,
            brand_id: seq.brand_id,
            brand_name: brand.name,
            brand_logo_url: brand.logo_url,
            brand_website: brand.website,
            campaign_id: seq.campaign_id,
            subject: seq.subject,
            scheduled_at: seq.scheduled_at,
            sequence_step: seq.sequence_step,
          });
        }

        // Only include sent emails in threads
        if (!seq.sent_at) return;

        const key = `${seq.brand_id}-${seq.campaign_id}`;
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
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="h-4 w-4 text-primary" />
            <span className="text-xs text-muted-foreground">Threads</span>
          </div>
          <div className="text-xl font-bold">{stats.total}</div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <Check className="h-4 w-4 text-green-500" />
            <span className="text-xs text-muted-foreground">Replied</span>
          </div>
          <div className="text-xl font-bold text-green-600">{stats.replied}</div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="h-4 w-4 text-amber-500" />
            <span className="text-xs text-muted-foreground">Scheduled</span>
          </div>
          <div className="text-xl font-bold text-amber-600">{stats.scheduled}</div>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by brand or subject..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="replied">Replied</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
          </SelectContent>
        </Select>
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

        <TabsContent value="threads" className="mt-4">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <Card key={i} className="p-4 animate-pulse">
                  <div className="h-5 bg-muted rounded w-1/3 mb-2" />
                  <div className="h-4 bg-muted rounded w-1/2" />
                </Card>
              ))}
            </div>
          ) : filteredThreads.length > 0 ? (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredThreads.map((thread) => {
                const unreadInThread = (thread.unread_reply_ids || []).filter(id => unreadReplyIds.has(id)).length;
                const hasUnread = unreadInThread > 0;
                
                return (
                  <Card 
                    key={`${thread.brand_id}-${thread.campaign_id}`}
                    className={cn(
                      "p-4 hover:bg-muted/50 cursor-pointer transition-colors relative",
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
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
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
                            <span className="whitespace-nowrap">{thread.emails_count} email{thread.emails_count > 1 ? 's' : ''}</span>
                            {thread.replies_count > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-green-600 whitespace-nowrap">{thread.replies_count} repl{thread.replies_count > 1 ? 'ies' : 'y'}</span>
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
            <Card className="p-8 text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No conversations yet</h3>
              <p className="text-sm text-muted-foreground">
                Send pitches to brands to start conversations
              </p>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="scheduled" className="mt-4">
          {filteredScheduled.length > 0 ? (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredScheduled.map((email) => (
                <Card key={email.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <BrandLogo
                        name={email.brand_name}
                        logoUrl={email.brand_logo_url}
                        website={email.brand_website}
                        size="sm"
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
                            {format(new Date(email.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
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
            <Card className="p-8 text-center">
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

              <div className="flex items-center justify-end px-6 py-4 border-t shrink-0">
                <div className="text-sm text-muted-foreground">
                  Last activity: {format(new Date(selectedThread.last_activity), "MMM d, yyyy")}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CampaignConversations;
