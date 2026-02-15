import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Mail, Target, DollarSign, ArrowRight, Rocket, Plus } from "lucide-react";

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    activeCampaigns: 0,
    totalDeals: 0,
    dealsWon: 0,
    revenue: 0,
    emailsSent: 0,
  });
  const [recentDeals, setRecentDeals] = useState<any[]>([]);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Parallel fetch - all queries run simultaneously instead of sequentially
      const [profileResult, campaignsResult, dealsResult] = await Promise.all([
        supabase.from("profiles").select("categories").eq("id", user.id).single(),
        supabase.from("campaigns").select("status, deals_won, emails_sent").eq("user_id", user.id),
        supabase.from("deals").select("status, amount").eq("user_id", user.id),
      ]);

      const profile = profileResult.data;
      const campaigns = campaignsResult.data;
      const deals = dealsResult.data;

      if (!profile?.categories || profile.categories.length === 0) {
        setNeedsOnboarding(true);
        return;
      }

      const wonDeals = deals?.filter((d) => d.status === "won") || [];
      const revenue = wonDeals.reduce((sum, deal) => sum + (Number(deal.amount) || 0), 0);

      setStats({
        activeCampaigns: campaigns?.filter((c) => c.status === "active").length || 0,
        totalDeals: deals?.length || 0,
        dealsWon: wonDeals.length,
        revenue,
        emailsSent: campaigns?.reduce((sum, c) => sum + (c.emails_sent || 0), 0) || 0,
      });

      setRecentDeals(deals?.slice(0, 5) || []);
    };

    fetchData();
  }, []);

  if (needsOnboarding) {
    return (
      <DashboardLayout>
        <div className="max-w-3xl mx-auto px-1">
          <Card className="p-6 sm:p-12 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
            <Rocket className="h-12 w-12 sm:h-16 sm:w-16 text-primary mx-auto mb-4 sm:mb-6" />
            <h1 className="text-2xl sm:text-4xl font-bold text-gray-900 mb-3 sm:mb-4">Welcome to Pittch!</h1>
            <p className="text-base sm:text-xl text-gray-600 mb-6 sm:mb-8">Let's set up your profile to start landing brand deals</p>
            <div className="space-y-4 max-w-md mx-auto">
              <Button
                className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-full hover:scale-105 transition-transform"
                size="lg"
                onClick={() => navigate("/settings")}
              >
                Complete Profile Setup
              </Button>
              <p className="text-xs sm:text-sm text-gray-500">Add your niche, content, and pricing to get started</p>
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">Dashboard</h1>
            <p className="text-sm sm:text-base text-gray-600">Track your campaigns and deals</p>
          </div>
          <Button
            className="bg-gray-900 hover:bg-gray-800 text-white rounded-full w-full sm:w-auto"
            onClick={() => navigate("/campaigns")}
          >
            <Plus className="mr-2 h-5 w-5" />
            Create Campaign
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6">
          <Card 
            className="p-3 sm:p-4 lg:p-6 bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-shadow cursor-pointer"
            onClick={() => navigate("/campaigns?status=active")}
          >
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <Target className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-primary" />
              <Badge className="bg-primary/10 text-primary border-0 text-[10px] sm:text-xs">
                {stats.activeCampaigns} active
              </Badge>
            </div>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 leading-tight">
              {stats.activeCampaigns}
            </div>
            <div className="text-[10px] sm:text-xs lg:text-sm text-gray-600 leading-tight">Active Campaigns</div>
          </Card>

          <Card 
            className="p-3 sm:p-4 lg:p-6 bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-shadow cursor-pointer"
            onClick={() => navigate("/emails")}
          >
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <Mail className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-primary" />
            </div>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 leading-tight">
              {stats.emailsSent}
            </div>
            <div className="text-[10px] sm:text-xs lg:text-sm text-gray-600 leading-tight">Emails Sent</div>
          </Card>

          <Card 
            className="p-3 sm:p-4 lg:p-6 bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg transition-shadow cursor-pointer"
            onClick={() => navigate("/deals")}
          >
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <TrendingUp className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-primary" />
              {stats.dealsWon > 0 && (
                <Badge className="bg-green-50 text-green-600 border-0 text-[10px] sm:text-xs">
                  {stats.dealsWon} won
                </Badge>
              )}
            </div>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 leading-tight">
              {stats.totalDeals}
            </div>
            <div className="text-[10px] sm:text-xs lg:text-sm text-gray-600 leading-tight">Total Deals</div>
          </Card>

          <Card className="p-3 sm:p-4 lg:p-6 bg-white rounded-xl sm:rounded-2xl border border-green-200 shadow-sm hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <DollarSign className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-green-500" />
            </div>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold text-green-600 leading-tight">
              ${stats.revenue.toLocaleString()}
            </div>
            <div className="text-[10px] sm:text-xs lg:text-sm text-gray-600 leading-tight">Total Revenue</div>
          </Card>
        </div>

        {/* Recent Deals */}
        <Card className="p-4 sm:p-6 bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Recent Deals</h2>
            <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900 px-2 sm:px-4" onClick={() => navigate("/deals")}>
              <span className="hidden sm:inline">View All</span>
              <span className="sm:hidden">All</span>
              <ArrowRight className="ml-1 sm:ml-2 h-4 w-4" />
            </Button>
          </div>

          {recentDeals.length > 0 ? (
            <div className="space-y-2 sm:space-y-3">
              {recentDeals.map((deal) => (
                <div
                  key={deal.id}
                  className="flex items-center justify-between p-3 sm:p-4 rounded-lg sm:rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-gray-900 text-sm sm:text-base truncate">{deal.brand_name}</div>
                    <div className="text-xs sm:text-sm text-gray-600">{deal.amount ? `$${deal.amount}` : "No amount set"}</div>
                  </div>
                  <Badge
                    className={`shrink-0 text-[10px] sm:text-xs ${
                      deal.status === "won"
                        ? "bg-green-50 text-green-600 border-0"
                        : deal.status === "negotiating"
                          ? "bg-yellow-50 text-yellow-600 border-0"
                          : deal.status === "contacted"
                            ? "bg-blue-50 text-blue-600 border-0"
                            : "bg-gray-100 text-gray-600 border-0"
                    }`}
                  >
                    {deal.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 sm:py-12 text-gray-500">
              <TrendingUp className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 opacity-50" />
              <p className="text-sm sm:text-base">No deals yet. Create a campaign to get started!</p>
            </div>
          )}
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6">
          <Card
            className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm cursor-pointer hover:shadow-lg active:scale-[0.98] sm:hover:scale-[1.02] transition-all"
            onClick={() => navigate("/settings")}
          >
            <h3 className="font-semibold text-gray-900 mb-1 sm:mb-2">Update Pricing</h3>
            <p className="text-xs sm:text-sm text-gray-600">Set your rates and payment info</p>
          </Card>

          <Card
            className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm cursor-pointer hover:shadow-lg active:scale-[0.98] sm:hover:scale-[1.02] transition-all"
            onClick={() => navigate("/campaigns")}
          >
            <h3 className="font-semibold text-gray-900 mb-1 sm:mb-2">Launch Campaign</h3>
            <p className="text-xs sm:text-sm text-gray-600">Start reaching out to brands</p>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
