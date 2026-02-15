import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Building2, Mail, MailOpen, MessageSquare, Receipt, 
  Calendar, DollarSign, ExternalLink, TrendingUp, Clock,
  FileText, Check, AlertCircle, Globe, ArrowUpRight
} from "lucide-react";
import { format } from "date-fns";
import { EmailThreadView } from "@/components/email/EmailThreadView";

interface BrandHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal: {
    id: string;
    brand_id: string | null;
    brand_name: string;
    campaign_id: string | null;
    status: string;
    amount: number | null;
    created_at: string;
    updated_at: string;
    notes: string | null;
    status_history?: any[];
  } | null;
}

interface ActivityItem {
  id: string;
  type: 'email_sent' | 'email_opened' | 'email_replied' | 'status_change' | 'invoice_created' | 'invoice_sent' | 'invoice_paid' | 'deal_created';
  title: string;
  description?: string;
  timestamp: string;
  metadata?: any;
}

interface EmailSequence {
  id: string;
  subject: string;
  sent_at: string | null;
  opened_at: string | null;
  replied_at: string | null;
  reply_status: string | null;
}

interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  status: string;
  due_date: string;
  created_at: string;
  sent_at: string | null;
  paid_at: string | null;
}

export function BrandHistoryDialog({ open, onOpenChange, deal }: BrandHistoryDialogProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [emails, setEmails] = useState<EmailSequence[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [brand, setBrand] = useState<any>(null);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);

  useEffect(() => {
    if (open && deal) {
      fetchBrandHistory();
    }
  }, [open, deal]);

  const fetchBrandHistory = async () => {
    if (!deal) return;
    setLoading(true);

    try {
      const activityList: ActivityItem[] = [];

      // Fetch brand details
      if (deal.brand_id) {
        const { data: brandData } = await supabase
          .from("brands")
          .select("*")
          .eq("id", deal.brand_id)
          .maybeSingle();
        setBrand(brandData);
      }

      // Add deal created event
      activityList.push({
        id: `deal-created-${deal.id}`,
        type: 'deal_created',
        title: 'Deal created',
        description: `Initial status: Lead`,
        timestamp: deal.created_at,
      });

      // Add status history events
      if (deal.status_history && Array.isArray(deal.status_history)) {
        deal.status_history.forEach((entry: any, index: number) => {
          activityList.push({
            id: `status-${deal.id}-${index}`,
            type: 'status_change',
            title: `Status changed to ${entry.status}`,
            timestamp: entry.changed_at,
            metadata: { status: entry.status },
          });
        });
      }

      // Fetch email sequences
      if (deal.brand_id) {
        const { data: emailsData } = await supabase
          .from("email_sequences")
          .select("id, subject, sent_at, opened_at, replied_at, reply_status")
          .eq("brand_id", deal.brand_id)
          .not("sent_at", "is", null)
          .order("sent_at", { ascending: false });

        if (emailsData) {
          setEmails(emailsData);
          
          emailsData.forEach(email => {
            if (email.sent_at) {
              activityList.push({
                id: `sent-${email.id}`,
                type: 'email_sent',
                title: 'Email sent',
                description: email.subject,
                timestamp: email.sent_at,
                metadata: { emailId: email.id },
              });
            }
            if (email.opened_at) {
              activityList.push({
                id: `opened-${email.id}`,
                type: 'email_opened',
                title: 'Email opened',
                description: email.subject,
                timestamp: email.opened_at,
                metadata: { emailId: email.id },
              });
            }
            if (email.replied_at) {
              activityList.push({
                id: `replied-${email.id}`,
                type: 'email_replied',
                title: email.reply_status === 'auto_reply' ? 'Auto-reply received' : 'Reply received',
                description: email.subject,
                timestamp: email.replied_at,
                metadata: { emailId: email.id, status: email.reply_status },
              });
            }
          });
        }
      }

      // Fetch invoices
      if (deal.brand_id) {
        const { data: invoicesData } = await supabase
          .from("invoices")
          .select("id, invoice_number, amount, status, due_date, created_at, sent_at, paid_at")
          .eq("brand_id", deal.brand_id)
          .order("created_at", { ascending: false });

        if (invoicesData) {
          setInvoices(invoicesData);
          
          invoicesData.forEach(invoice => {
            activityList.push({
              id: `invoice-created-${invoice.id}`,
              type: 'invoice_created',
              title: `Invoice #${invoice.invoice_number} created`,
              description: `$${invoice.amount.toLocaleString()}`,
              timestamp: invoice.created_at,
              metadata: { invoiceId: invoice.id },
            });
            if (invoice.sent_at) {
              activityList.push({
                id: `invoice-sent-${invoice.id}`,
                type: 'invoice_sent',
                title: `Invoice #${invoice.invoice_number} sent`,
                timestamp: invoice.sent_at,
                metadata: { invoiceId: invoice.id },
              });
            }
            if (invoice.paid_at) {
              activityList.push({
                id: `invoice-paid-${invoice.id}`,
                type: 'invoice_paid',
                title: `Invoice #${invoice.invoice_number} paid`,
                description: `$${invoice.amount.toLocaleString()}`,
                timestamp: invoice.paid_at,
                metadata: { invoiceId: invoice.id },
              });
            }
          });
        }
      }

      // Sort by timestamp descending
      activityList.sort((a, b) => 
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      setActivities(activityList);
    } catch (error) {
      console.error("Error fetching brand history:", error);
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'email_sent': return <Mail className="h-4 w-4 text-blue-500" />;
      case 'email_opened': return <MailOpen className="h-4 w-4 text-purple-500" />;
      case 'email_replied': return <MessageSquare className="h-4 w-4 text-green-500" />;
      case 'status_change': return <TrendingUp className="h-4 w-4 text-orange-500" />;
      case 'invoice_created': return <FileText className="h-4 w-4 text-muted-foreground" />;
      case 'invoice_sent': return <Mail className="h-4 w-4 text-blue-500" />;
      case 'invoice_paid': return <Check className="h-4 w-4 text-green-500" />;
      case 'deal_created': return <Building2 className="h-4 w-4 text-primary" />;
      default: return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { className: string }> = {
      lead: { className: 'bg-muted text-muted-foreground' },
      contacted: { className: 'bg-blue-100 text-blue-800' },
      negotiating: { className: 'bg-orange-100 text-orange-800' },
      won: { className: 'bg-green-100 text-green-800' },
      lost: { className: 'bg-red-100 text-red-800' },
    };
    return config[status] || config.lead;
  };

  const getInvoiceStatusBadge = (status: string) => {
    const config: Record<string, { className: string }> = {
      draft: { className: 'bg-muted text-muted-foreground' },
      sent: { className: 'bg-blue-100 text-blue-800' },
      paid: { className: 'bg-green-100 text-green-800' },
      overdue: { className: 'bg-red-100 text-red-800' },
      cancelled: { className: 'bg-muted text-muted-foreground' },
    };
    return config[status] || config.draft;
  };

  if (!deal) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <DialogTitle className="text-xl font-bold">{deal.brand_name}</DialogTitle>
                  {deal.campaign_id && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenChange(false);
                        navigate(`/campaigns/${deal.campaign_id}`);
                      }}
                      className="text-muted-foreground hover:text-primary transition-colors"
                      title="View in campaign"
                    >
                      <ArrowUpRight className="h-5 w-5" />
                    </button>
                  )}
                </div>
                {brand?.website && (
                  <a 
                    href={brand.website.startsWith('http') ? brand.website : `https://${brand.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    <Globe className="h-3 w-3" />
                    {brand.website}
                  </a>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={getStatusBadge(deal.status).className}>
                {deal.status.charAt(0).toUpperCase() + deal.status.slice(1)}
              </Badge>
              {deal.amount && (
                <Badge variant="outline" className="font-bold">
                  ${deal.amount.toLocaleString()}
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        <Separator className="my-4" />

        <Tabs defaultValue="activity" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="activity" className="gap-2">
              <Calendar className="h-4 w-4" />
              Activity
            </TabsTrigger>
            <TabsTrigger value="emails" className="gap-2">
              <Mail className="h-4 w-4" />
              Emails ({emails.length})
            </TabsTrigger>
            <TabsTrigger value="invoices" className="gap-2">
              <Receipt className="h-4 w-4" />
              Invoices ({invoices.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-hidden mt-4">
            <TabsContent value="activity" className="h-full mt-0">
              <ScrollArea className="h-[400px]">
                {loading ? (
                  <div className="space-y-4 pr-4">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="flex items-start gap-3">
                        <Skeleton className="h-8 w-8 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-1/3 mb-2" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : activities.length > 0 ? (
                  <div className="space-y-1 pr-4">
                    {activities.map((activity, index) => (
                      <div 
                        key={activity.id}
                        className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted shrink-0">
                          {getActivityIcon(activity.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm text-foreground">
                            {activity.title}
                          </div>
                          {activity.description && (
                            <div className="text-xs text-muted-foreground truncate">
                              {activity.description}
                            </div>
                          )}
                          <div className="text-xs text-muted-foreground mt-1">
                            {format(new Date(activity.timestamp), "MMM d, yyyy 'at' h:mm a")}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No activity recorded yet</p>
                  </div>
                )}
              </ScrollArea>
            </TabsContent>

            <TabsContent value="emails" className="h-full mt-0">
              {selectedEmailId ? (
                <div className="h-[400px] flex flex-col">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setSelectedEmailId(null)}
                    className="mb-2 self-start"
                  >
                    ← Back to list
                  </Button>
                  <EmailThreadView 
                    brandId={deal.brand_id!}
                    campaignId={deal.campaign_id!}
                    brandName={deal.brand_name}
                  />
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  {emails.length > 0 ? (
                    <div className="space-y-2 pr-4">
                      {emails.map((email) => (
                        <Card 
                          key={email.id}
                          className="p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => setSelectedEmailId(email.id)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm truncate">{email.subject}</div>
                              <div className="text-xs text-muted-foreground">
                                {email.sent_at && format(new Date(email.sent_at), "MMM d, yyyy")}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {email.replied_at && (
                                <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">
                                  Replied
                                </Badge>
                              )}
                              {email.opened_at && !email.replied_at && (
                                <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                                  Opened
                                </Badge>
                              )}
                              <ExternalLink className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No emails sent yet</p>
                    </div>
                  )}
                </ScrollArea>
              )}
            </TabsContent>

            <TabsContent value="invoices" className="h-full mt-0">
              <ScrollArea className="h-[400px]">
                {invoices.length > 0 ? (
                  <div className="space-y-2 pr-4">
                    {invoices.map((invoice) => (
                      <Card 
                        key={invoice.id}
                        className="p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => {
                          onOpenChange(false);
                          navigate(`/invoices`);
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-sm">Invoice #{invoice.invoice_number}</div>
                            <div className="text-xs text-muted-foreground">
                              Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold text-sm">
                              ${invoice.amount.toLocaleString()}
                            </span>
                            <Badge className={getInvoiceStatusBadge(invoice.status).className}>
                              {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                            </Badge>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Receipt className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No invoices created yet</p>
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          </div>
        </Tabs>

        <Separator className="my-4" />

        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Created {format(new Date(deal.created_at), "MMM d, yyyy")}
          </div>
          {deal.campaign_id && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                navigate(`/campaigns/${deal.campaign_id}`);
              }}
              className="gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              View Campaign
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}