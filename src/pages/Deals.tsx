import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { supabase } from "@/integrations/supabase/client";
import DealAmountDialog from "@/components/DealAmountDialog";
import { BrandHistoryDialog } from "@/components/deals/BrandHistoryDialog";
import { InvoiceTab } from "@/components/millie/InvoiceTab";
import BrandLogo from "@/components/BrandLogo";
import { TrendingUp, Mail, MailOpen, MessageSquare, DollarSign, Calendar, Building2, Wallet, Receipt, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
interface Deal {
  id: string;
  brand_name: string;
  amount: number | null;
  status: "lead" | "contacted" | "negotiating" | "won" | "lost";
  notes: string | null;
  created_at: string;
  updated_at: string;
  brand_id: string | null;
  campaign_id: string | null;
  brand_logo_url?: string | null;
  brand_website?: string | null;
}
interface EmailStats {
  brand_id: string;
  sent: number;
  opened: number;
  clicked: number;
  replied: number;
  last_opened_at?: string;
  last_replied_at?: string;
}
const statusConfig = {
  lead: {
    label: "Lead",
    color: "bg-gray-500",
    icon: Building2,
  },
  contacted: {
    label: "Contacted",
    color: "bg-blue-500",
    icon: Mail,
  },
  negotiating: {
    label: "Negotiating",
    color: "bg-orange-500",
    icon: MessageSquare,
  },
  won: {
    label: "Won",
    color: "bg-green-500",
    icon: TrendingUp,
  },
  lost: {
    label: "Lost",
    color: "bg-red-500",
    icon: DollarSign,
  },
};
const Deals = () => {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [emailStats, setEmailStats] = useState<Record<string, EmailStats>>({});
  const [loading, setLoading] = useState(true);
  const [selectedCampaign, setSelectedCampaign] = useState<string>("all");
  const [campaigns, setCampaigns] = useState<any[]>([]);

  // Deal amount dialog state
  const [dealAmountDialogOpen, setDealAmountDialogOpen] = useState(false);
  const [pendingWonDeal, setPendingWonDeal] = useState<Deal | null>(null);
  
  // Brand history dialog state
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  
  // Invoices sheet state
  const [showInvoices, setShowInvoices] = useState(false);
  const [prefilledBrandId, setPrefilledBrandId] = useState<string | null>(null);
  const [prefilledBrandName, setPrefilledBrandName] = useState<string | null>(null);
  
  const handleSendInvoice = (deal: Deal) => {
    setPrefilledBrandId(deal.brand_id);
    setPrefilledBrandName(deal.brand_name);
    setShowInvoices(true);
  };
  useEffect(() => {
    fetchData();
  }, [selectedCampaign]);
  const fetchData = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch campaigns
      const { data: campaignsData } = await supabase
        .from("campaigns")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", {
          ascending: false,
        });
      if (campaignsData) setCampaigns(campaignsData);

      // Fetch deals
      let dealsQuery = supabase.from("deals").select("*").eq("user_id", user.id).order("updated_at", {
        ascending: false,
      });
      if (selectedCampaign !== "all") {
        dealsQuery = dealsQuery.eq("campaign_id", selectedCampaign);
      }
      const { data: dealsData } = await dealsQuery;

      // Fetch brand logo info for deals with brand_id
      if (dealsData) {
        const brandIds = [...new Set(dealsData.map((d) => d.brand_id).filter(Boolean))] as string[];
        if (brandIds.length > 0) {
          const { data: brandsData } = await supabase
            .from("brands")
            .select("id, logo_url, website")
            .in("id", brandIds);
          
          const brandLogoMap = new Map(brandsData?.map(b => [b.id, { logo_url: b.logo_url, website: b.website }]));
          dealsData.forEach(deal => {
            if (deal.brand_id && brandLogoMap.has(deal.brand_id)) {
              (deal as Deal).brand_logo_url = brandLogoMap.get(deal.brand_id)?.logo_url;
              (deal as Deal).brand_website = brandLogoMap.get(deal.brand_id)?.website;
            }
          });
        }
        setDeals(dealsData as Deal[]);
      }

      // Fetch email stats for ALL brands in ONE query (fixes N+1 problem)
      const allBrandIds = [...new Set(dealsData?.map((d) => d.brand_id).filter(Boolean))] as string[];
      const statsMap: Record<string, EmailStats> = {};
      
      if (allBrandIds.length > 0) {
        const { data: allEmails } = await supabase
          .from("email_sequences")
          .select("brand_id, sent_at, opened_at, replied_at")
          .in("brand_id", allBrandIds);
        
        if (allEmails) {
          // Group emails by brand_id in JavaScript
          const emailsByBrand: Record<string, typeof allEmails> = {};
          allEmails.forEach(email => {
            if (!emailsByBrand[email.brand_id]) {
              emailsByBrand[email.brand_id] = [];
            }
            emailsByBrand[email.brand_id].push(email);
          });
          
          // Calculate stats for each brand
          for (const brandId of allBrandIds) {
            const emails = emailsByBrand[brandId] || [];
            statsMap[brandId] = {
              brand_id: brandId,
              sent: emails.filter((e) => e.sent_at).length,
              opened: emails.filter((e) => e.opened_at).length,
              clicked: 0,
              replied: emails.filter((e) => e.replied_at).length,
              last_opened_at: emails
                .filter((e) => e.opened_at)
                .sort((a, b) => new Date(b.opened_at!).getTime() - new Date(a.opened_at!).getTime())[0]?.opened_at,
              last_replied_at: emails
                .filter((e) => e.replied_at)
                .sort((a, b) => new Date(b.replied_at!).getTime() - new Date(a.replied_at!).getTime())[0]?.replied_at,
            };
          }
        }
      }
      setEmailStats(statsMap);
    } catch (error) {
      console.error("Error fetching deals:", error);
      toast.error("Failed to load deals");
    } finally {
      setLoading(false);
    }
  };
  const handleStatusChange = (deal: Deal, newStatus: Deal["status"]) => {
    if (newStatus === "won") {
      // Open dialog to enter deal amount
      setPendingWonDeal(deal);
      setDealAmountDialogOpen(true);
    } else {
      // Regular status update
      updateDealStatus(deal.id, newStatus);
    }
  };
  const handleConfirmWonDeal = async (amount: number) => {
    if (!pendingWonDeal) return;
    try {
      const { error } = await supabase
        .from("deals")
        .update({
          status: "won",
          amount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pendingWonDeal.id);
      if (error) throw error;
      toast.success(`Deal won! $${amount.toLocaleString()} added to revenue`);
      setDealAmountDialogOpen(false);
      setPendingWonDeal(null);
      fetchData();
    } catch (error) {
      console.error("Error updating deal:", error);
      toast.error("Failed to update deal");
    }
  };
  const updateDealStatus = async (dealId: string, newStatus: Deal["status"]) => {
    try {
      const { error } = await supabase
        .from("deals")
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", dealId);
      if (error) throw error;
      toast.success("Deal status updated");
      fetchData();
    } catch (error) {
      console.error("Error updating deal:", error);
      toast.error("Failed to update deal status");
    }
  };
  const calculateStats = () => {
    const totalDeals = deals.length;
    const wonDeals = deals.filter((d) => d.status === "won");
    const wonDealsValue = wonDeals.reduce((sum, d) => sum + (d.amount || 0), 0);
    const totalPipelineValue = deals.reduce((sum, d) => sum + (d.amount || 0), 0);
    const conversionRate = totalDeals > 0 ? ((wonDeals.length / totalDeals) * 100).toFixed(1) : "0";
    const totalSent = Object.values(emailStats).reduce((sum, s) => sum + s.sent, 0);
    const totalOpened = Object.values(emailStats).reduce((sum, s) => sum + s.opened, 0);
    const totalReplied = Object.values(emailStats).reduce((sum, s) => sum + s.replied, 0);
    const openRate = totalSent > 0 ? ((totalOpened / totalSent) * 100).toFixed(1) : "0";
    const replyRate = totalSent > 0 ? ((totalReplied / totalSent) * 100).toFixed(1) : "0";
    return {
      totalDeals,
      wonDealsCount: wonDeals.length,
      wonDealsValue,
      totalPipelineValue,
      conversionRate,
      totalSent,
      openRate,
      replyRate,
    };
  };
  const stats = calculateStats();
  const dealsByStatus = (status: Deal["status"]) => deals.filter((d) => d.status === status);
  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex justify-center items-center h-96">Loading...</div>
      </DashboardLayout>
    );
  }
  // Full page invoices view
  if (showInvoices) {
    return (
      <DashboardLayout>
        <div className="space-y-4 sm:space-y-6">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => {
                setShowInvoices(false);
                setPrefilledBrandId(null);
                setPrefilledBrandName(null);
              }}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-xl sm:text-2xl md:text-4xl font-bold">Invoices</h1>
          </div>
          <InvoiceTab 
            preselectedBrandId={prefilledBrandId}
            preselectedBrandName={prefilledBrandName}
            autoStartCreate={!!prefilledBrandId}
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <h1 className="text-xl sm:text-2xl md:text-4xl font-bold">Deals Pipeline</h1>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setPrefilledBrandId(null);
                setPrefilledBrandName(null);
                setShowInvoices(true);
              }}
              className="flex items-center gap-2"
            >
              <Receipt className="h-4 w-4" />
              <span className="hidden sm:inline">Invoices</span>
            </Button>
            <Select value={selectedCampaign} onValueChange={setSelectedCampaign}>
              <SelectTrigger className="w-full sm:w-64 h-10 sm:h-11">
                <SelectValue placeholder="All Campaigns" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Campaigns</SelectItem>
                {campaigns.map((campaign) => (
                  <SelectItem key={campaign.id} value={campaign.id}>
                    {campaign.category} brands
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats Overview - Grid layout, stacks on mobile */}
        <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 xl:gap-4">
          <Card className="p-3 xl:p-6 bg-white">
            <div className="flex items-center gap-2 xl:gap-4">
              <div className="p-2 xl:p-3 rounded-lg xl:rounded-xl bg-primary/10 shrink-0">
                <TrendingUp className="h-4 w-4 xl:h-6 xl:w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg xl:text-3xl font-bold leading-tight">{stats.totalDeals}</div>
                <div className="text-xs xl:text-sm text-muted-foreground leading-tight">Deals</div>
              </div>
            </div>
          </Card>

          <Card className="p-3 xl:p-6 bg-white">
            <div className="flex items-center gap-2 xl:gap-4">
              <div className="p-2 xl:p-3 rounded-lg xl:rounded-xl bg-blue-500/10 shrink-0">
                <Wallet className="h-4 w-4 xl:h-6 xl:w-6 text-blue-500" />
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="text-base sm:text-lg xl:text-3xl font-bold leading-tight truncate">
                  ${stats.totalPipelineValue.toLocaleString()}
                </div>
                <div className="text-xs xl:text-sm text-muted-foreground leading-tight">Pipeline</div>
              </div>
            </div>
          </Card>

          <Card className="p-3 xl:p-6 xl:border-green-500/30 bg-white">
            <div className="flex items-center gap-2 xl:gap-4">
              <div className="p-2 xl:p-3 rounded-lg xl:rounded-xl bg-green-500/10 shrink-0">
                <DollarSign className="h-4 w-4 xl:h-6 xl:w-6 text-green-500" />
              </div>
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="text-base sm:text-lg xl:text-3xl font-bold text-green-500 leading-tight truncate">
                  ${stats.wonDealsValue.toLocaleString()}
                </div>
                <div className="text-xs xl:text-sm text-muted-foreground leading-tight">Won</div>
              </div>
            </div>
          </Card>

          <Card className="p-3 xl:p-6 bg-white">
            <div className="flex items-center gap-2 xl:gap-4">
              <div className="p-2 xl:p-3 rounded-lg xl:rounded-xl bg-purple-500/10 shrink-0">
                <MailOpen className="h-4 w-4 xl:h-6 xl:w-6 text-purple-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg xl:text-3xl font-bold leading-tight">{stats.openRate}%</div>
                <div className="text-xs xl:text-sm text-muted-foreground leading-tight">Opens</div>
              </div>
            </div>
          </Card>

          <Card className="p-3 xl:p-6 bg-white">
            <div className="flex items-center gap-2 xl:gap-4">
              <div className="p-2 xl:p-3 rounded-lg xl:rounded-xl bg-orange-500/10 shrink-0">
                <MessageSquare className="h-4 w-4 xl:h-6 xl:w-6 text-orange-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg xl:text-3xl font-bold leading-tight">{stats.replyRate}%</div>
                <div className="text-xs xl:text-sm text-muted-foreground leading-tight">Replies</div>
              </div>
            </div>
          </Card>
        </div>

        <Tabs defaultValue="list" className="w-full">
          <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex h-11 sm:h-10">
            <TabsTrigger value="list" className="text-sm h-9 sm:h-8">
              List View
            </TabsTrigger>
            <TabsTrigger value="pipeline" className="text-sm h-9 sm:h-8">
              Pipeline
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pipeline" className="mt-4 pb-20 md:pb-4">
            {/* Mobile: horizontal scroll, Desktop: grid columns */}
            <div className="flex overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 sm:overflow-visible sm:grid sm:grid-cols-5 gap-4 snap-x snap-mandatory sm:snap-none scrollbar-hide">
              {Object.entries(statusConfig).map(([status, config]) => {
                const statusDeals = dealsByStatus(status as Deal["status"]);
                const StatusIcon = config.icon;
                return (
                  <div key={status} className="min-w-[260px] sm:min-w-0 snap-start space-y-2 sm:space-y-3">
                    <div className="flex items-center gap-2 bg-background py-1 sticky top-0">
                      <div className={`w-2 h-2 rounded-full ${config.color}`}></div>
                      <h3 className="font-semibold text-sm sm:text-base">{config.label}</h3>
                      <Badge variant="secondary" className="ml-auto text-xs">
                        {statusDeals.length}
                      </Badge>
                    </div>

                    <div className="space-y-2 sm:space-y-3">
                      {statusDeals.map((deal) => {
                        const brandStats = deal.brand_id ? emailStats[deal.brand_id] : null;
                        return (
                          <Card
                            key={deal.id}
                            className="p-3 sm:p-4 space-y-2 sm:space-y-3 hover:shadow-lg transition-shadow cursor-pointer"
                            onClick={() => {
                              setSelectedDeal(deal);
                              setHistoryDialogOpen(true);
                            }}
                          >
                            <div className="flex items-start gap-2">
                              <BrandLogo
                                name={deal.brand_name}
                                logoUrl={deal.brand_logo_url}
                                website={deal.brand_website}
                                size="sm"
                              />
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-sm sm:text-base mb-1 truncate">{deal.brand_name}</h4>
                                {deal.amount && (
                                  <p className="text-base sm:text-lg font-bold text-primary">
                                    ${deal.amount.toLocaleString()}
                                  </p>
                                )}
                              </div>
                              <StatusIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            </div>

                            {brandStats && (
                              <div className="space-y-1.5 sm:space-y-2 pt-2 border-t">
                                <div className="flex items-center gap-2 text-xs sm:text-sm">
                                  <Mail className="h-3 w-3 flex-shrink-0" />
                                  <span className="text-muted-foreground">Sent:</span>
                                  <span className="font-medium">{brandStats.sent}</span>
                                </div>

                                {brandStats.opened > 0 && (
                                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                                    <MailOpen className="h-3 w-3 text-blue-500 flex-shrink-0" />
                                    <span className="text-muted-foreground">Opened:</span>
                                    <span className="font-medium">{brandStats.opened}</span>
                                  </div>
                                )}

                                {brandStats.replied > 0 && (
                                  <div className="flex items-center gap-2 text-xs sm:text-sm">
                                    <MessageSquare className="h-3 w-3 text-green-500 flex-shrink-0" />
                                    <span className="text-muted-foreground">Replied:</span>
                                    <span className="font-medium">{brandStats.replied}</span>
                                  </div>
                                )}

                                {brandStats.last_opened_at && (
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Calendar className="h-3 w-3 flex-shrink-0" />
                                    <span className="truncate">
                                      Last: {new Date(brandStats.last_opened_at).toLocaleDateString()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            <Select
                              value={deal.status}
                              onValueChange={(value) => handleStatusChange(deal, value as Deal["status"])}
                            >
                              <SelectTrigger 
                                className="w-full h-9 sm:h-10 text-xs sm:text-sm"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(statusConfig).map(([key, config]) => (
                                  <SelectItem key={key} value={key}>
                                    {config.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            
                            {deal.status === 'won' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSendInvoice(deal);
                                }}
                                className="w-full mt-2"
                              >
                                <Receipt className="h-3 w-3 mr-1" />
                                Send Invoice
                              </Button>
                            )}
                          </Card>
                        );
                      })}

                      {statusDeals.length === 0 && (
                        <Card className="p-4 sm:p-6 text-center text-muted-foreground">
                          <StatusIcon className="h-6 w-6 sm:h-8 sm:w-8 mx-auto mb-2 opacity-50" />
                          <p className="text-xs sm:text-sm">No deals</p>
                        </Card>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="list" className="space-y-3 sm:space-y-4 mt-4">
            {deals.length === 0 ? (
              <Card className="p-8 sm:p-12 text-center">
                <TrendingUp className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-3 sm:mb-4 text-muted-foreground" />
                <h3 className="text-lg sm:text-xl font-semibold mb-2">No Deals Yet</h3>
                <p className="text-sm sm:text-base text-muted-foreground">
                  Create campaigns and find leads to start tracking deals
                </p>
              </Card>
            ) : (
              deals.map((deal) => {
                const config = statusConfig[deal.status];
                const brandStats = deal.brand_id ? emailStats[deal.brand_id] : null;
                return (
                  <Card 
                    key={deal.id} 
                    className="p-3 sm:p-6 border-white bg-white cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => {
                      setSelectedDeal(deal);
                      setHistoryDialogOpen(true);
                    }}
                  >
                    <div className="flex flex-col gap-3 sm:gap-4">
                      {/* Header row */}
                      <div className="flex items-start gap-3">
                        <BrandLogo
                          name={deal.brand_name}
                          logoUrl={deal.brand_logo_url}
                          website={deal.brand_website}
                          size="md"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="text-base sm:text-xl font-semibold truncate max-w-[180px] sm:max-w-none">{deal.brand_name}</h3>
                            <Badge className={`${config.color} text-white text-[10px] sm:text-xs`}>{config.label}</Badge>
                          </div>

                          {deal.amount && (
                            <p className="text-lg sm:text-2xl font-bold text-primary">
                              ${deal.amount.toLocaleString()}
                            </p>
                          )}

                          {deal.notes && (
                            <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-1 sm:line-clamp-2">{deal.notes}</p>
                          )}
                        </div>
                      </div>

                      {/* Status selector and Send Invoice - side by side on desktop */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Select
                          value={deal.status}
                          onValueChange={(value) => handleStatusChange(deal, value as Deal["status"])}
                        >
                          <SelectTrigger 
                            className="w-full sm:w-36 h-10 sm:h-10 text-sm"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(statusConfig).map(([key, config]) => (
                              <SelectItem key={key} value={key}>
                                {config.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        
                        {deal.status === 'won' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSendInvoice(deal);
                            }}
                            className="h-10"
                          >
                            <Receipt className="h-4 w-4 mr-2" />
                            Send Invoice
                          </Button>
                        )}
                      </div>

                      {/* Stats row */}
                      {brandStats && (
                        <div className="grid grid-cols-3 gap-2 sm:gap-6 pt-3 border-t">
                          <div className="text-center">
                            <div className="flex items-center justify-center gap-1 sm:gap-2 mb-0.5 sm:mb-1">
                              <Mail className="h-3 w-3 sm:h-4 sm:w-4 text-muted-foreground" />
                              <span className="text-lg sm:text-2xl font-bold">{brandStats.sent}</span>
                            </div>
                            <p className="text-[10px] sm:text-xs text-muted-foreground">Sent</p>
                          </div>

                          <div className="text-center">
                            <div className="flex items-center justify-center gap-1 sm:gap-2 mb-0.5 sm:mb-1">
                              <MailOpen className="h-3 w-3 sm:h-4 sm:w-4 text-blue-500" />
                              <span className="text-lg sm:text-2xl font-bold">{brandStats.opened}</span>
                            </div>
                            <p className="text-[10px] sm:text-xs text-muted-foreground">Opens</p>
                          </div>

                          <div className="text-center">
                            <div className="flex items-center justify-center gap-1 sm:gap-2 mb-0.5 sm:mb-1">
                              <MessageSquare className="h-3 w-3 sm:h-4 sm:w-4 text-green-500" />
                              <span className="text-lg sm:text-2xl font-bold">{brandStats.replied}</span>
                            </div>
                            <p className="text-[10px] sm:text-xs text-muted-foreground">Replies</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </div>

      <DealAmountDialog
        open={dealAmountDialogOpen}
        onOpenChange={setDealAmountDialogOpen}
        brandName={pendingWonDeal?.brand_name || ""}
        currentAmount={pendingWonDeal?.amount}
        onConfirm={handleConfirmWonDeal}
      />
      
      <BrandHistoryDialog
        open={historyDialogOpen}
        onOpenChange={setHistoryDialogOpen}
        deal={selectedDeal}
      />
      
    </DashboardLayout>
  );
};
export default Deals;
