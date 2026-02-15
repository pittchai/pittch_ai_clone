import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import SubscriptionGate from "@/components/SubscriptionGate";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Megaphone, Plus, CheckCircle, Mail, TrendingUp } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { toast } from "sonner";
import CampaignCardSkeleton from "@/components/campaign/CampaignCardSkeleton";

const Campaigns = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { plan, loading: subscriptionLoading } = useSubscription();
  
  const statusFilter = searchParams.get("status");

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    // Optimized: Only select needed columns
    const { data: campaignsData } = await supabase
      .from("campaigns")
      .select("id, name, category, status, deals_won, emails_sent, responses, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setCampaigns(campaignsData || []);
    setLoading(false);
  };

  // Campaign limits by plan
  const getCampaignLimit = (userPlan: string | null) => {
    switch (userPlan) {
      case "free":
        return 1;
      case "starter":
      case "starter_growth":
      case "growth":
        return 4;
      case "starter_pro":
        return 10;
      case "pro":
        return Infinity;
      default:
        return 0;
    }
  };

  const campaignLimit = getCampaignLimit(plan);
  const isLimitReached = campaigns.length >= campaignLimit;

  const handleNewCampaign = () => {
    if (isLimitReached) {
      const limitText = campaignLimit === Infinity ? "unlimited" : campaignLimit;
      toast.error(
        `Your plan allows maximum ${limitText} campaigns. You currently have ${campaigns.length} campaigns. Upgrade to Pro for unlimited campaigns.`,
      );
      return;
    }
    navigate("/campaigns/create");
  };

  return (
    <DashboardLayout>
      <SubscriptionGate>
        <div className="space-y-4 sm:space-y-6 pb-20 md:pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">Campaigns</h1>
              <p className="text-sm sm:text-base text-gray-600">Create AI-powered outreach campaigns</p>
            </div>

            <Button
              className="bg-gray-900 hover:bg-gray-800 text-white rounded-full w-full sm:w-auto"
              onClick={handleNewCampaign}
              disabled={isLimitReached || subscriptionLoading}
            >
              <Plus className="mr-2 h-5 w-5" />
              New Campaign
              {isLimitReached && " (Limit Reached)"}
            </Button>
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-2">
            <Button
              variant={!statusFilter ? "default" : "outline"}
              size="sm"
              className={!statusFilter ? "bg-gray-900 text-white" : ""}
              onClick={() => setSearchParams({})}
            >
              All ({campaigns.length})
            </Button>
            <Button
              variant={statusFilter === "active" ? "default" : "outline"}
              size="sm"
              className={statusFilter === "active" ? "bg-gray-900 text-white" : ""}
              onClick={() => setSearchParams({ status: "active" })}
            >
              Active ({campaigns.filter(c => c.status === "active").length})
            </Button>
            <Button
              variant={statusFilter === "draft" ? "default" : "outline"}
              size="sm"
              className={statusFilter === "draft" ? "bg-gray-900 text-white" : ""}
              onClick={() => setSearchParams({ status: "draft" })}
            >
              Drafts ({campaigns.filter(c => c.status === "draft").length})
            </Button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <CampaignCardSkeleton key={i} />
              ))}
            </div>
          ) : (() => {
            const displayedCampaigns = statusFilter 
              ? campaigns.filter(c => c.status === statusFilter)
              : campaigns;
            
            return displayedCampaigns.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {displayedCampaigns.map((campaign) => (
                <Card
                  key={campaign.id}
                  className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-primary/30 active:scale-[0.98] transition-all cursor-pointer"
                  onClick={() => navigate(`/campaigns/${campaign.id}`)}
                >
                  <div className="flex items-center justify-between mb-3 sm:mb-4">
                    <Badge
                      className={`text-xs ${
                        campaign.status === "active"
                          ? "bg-green-50 text-green-600 border-0"
                          : campaign.status === "draft"
                            ? "bg-yellow-50 text-yellow-600 border-0"
                            : "bg-gray-100 text-gray-600 border-0"
                      }`}
                    >
                      {campaign.status}
                    </Badge>
                    <Megaphone className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                  </div>

                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-1 sm:mb-2">{campaign.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">{campaign.category}</p>

                  <div className="grid grid-cols-3 gap-1 sm:gap-2 text-xs sm:text-sm">
                    <div className="flex flex-col items-center p-1.5 sm:p-2 bg-gray-50 rounded-lg">
                      <CheckCircle className="h-3 w-3 sm:h-4 sm:w-4 text-primary mb-0.5 sm:mb-1" />
                      <span className="font-semibold text-gray-900 text-xs sm:text-sm">
                        {campaign.deals_won ?? 0}
                      </span>
                      <span className="text-[9px] sm:text-xs text-gray-500 leading-tight">Deals Won</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 sm:p-2 bg-gray-50 rounded-lg">
                      <Mail className="h-3 w-3 sm:h-4 sm:w-4 text-primary mb-0.5 sm:mb-1" />
                      <span className="font-semibold text-gray-900 text-xs sm:text-sm">
                        {campaign.emails_sent || 0}
                      </span>
                      <span className="text-[9px] sm:text-xs text-gray-500 leading-tight">Sent</span>
                    </div>
                    <div className="flex flex-col items-center p-1.5 sm:p-2 bg-gray-50 rounded-lg">
                      <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-primary mb-0.5 sm:mb-1" />
                      <span className="font-semibold text-gray-900 text-xs sm:text-sm">{campaign.responses || 0}</span>
                      <span className="text-[9px] sm:text-xs text-gray-500 leading-tight">Replies</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-8 sm:p-12 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
              <Megaphone className="h-12 w-12 sm:h-16 sm:w-16 mx-auto mb-3 sm:mb-4 text-primary" />
              <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
                {statusFilter ? `No ${statusFilter} campaigns` : "Create Your First Campaign"}
              </h3>
              <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">
                {statusFilter 
                  ? `You don't have any ${statusFilter} campaigns yet`
                  : "AI will generate a personalized pitch and help you reach brands"
                }
              </p>
              {!statusFilter && (
                <Button
                  className="bg-gray-900 hover:bg-gray-800 text-white rounded-full w-full sm:w-auto"
                  onClick={handleNewCampaign}
                  disabled={isLimitReached || subscriptionLoading}
                >
                  <Plus className="mr-2 h-5 w-5" />
                  Create Campaign
                </Button>
              )}
            </Card>
          );
          })()}
        </div>
      </SubscriptionGate>
    </DashboardLayout>
  );
};

export default Campaigns;
