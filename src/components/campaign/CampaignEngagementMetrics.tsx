import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { BarChart3, Eye, Users, FileText, Percent, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CampaignEngagementMetricsProps {
  formData: {
    engagementMetrics: {
      totalViews: number;
      avgEngagement: number;
      brandsWorkedWith: number;
      contentPieces: number;
    };
    includeEngagementMetrics: boolean;
  };
  setFormData: (data: any) => void;
}

const CampaignEngagementMetrics = ({ formData, setFormData }: CampaignEngagementMetricsProps) => {
  const [loading, setLoading] = useState(true);
  const [hasExistingData, setHasExistingData] = useState(false);

  // Fetch metrics from profile or most recent campaign on mount
  useEffect(() => {
    const fetchMetrics = async () => {
      setLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // First try to get from profile (Settings)
        const { data: profileData } = await supabase
          .from("profiles")
          .select("total_views, avg_engagement_rate, brands_worked_with, content_pieces")
          .eq("id", user.id)
          .single();

        if (profileData) {
          const hasData = (profileData.total_views || 0) > 0 || 
                          (profileData.avg_engagement_rate || 0) > 0 ||
                          (profileData.brands_worked_with || 0) > 0 ||
                          (profileData.content_pieces || 0) > 0;
          
          setHasExistingData(hasData);
          
          if (hasData) {
            setFormData({
              ...formData,
              engagementMetrics: {
                totalViews: profileData.total_views || 0,
                avgEngagement: profileData.avg_engagement_rate || 0,
                brandsWorkedWith: profileData.brands_worked_with || 0,
                contentPieces: profileData.content_pieces || 0,
              }
            });
            return;
          }
        }

        // If no profile data, try to get from most recent campaign
        const { data: campaignData } = await supabase
          .from("campaigns")
          .select("engagement_metrics")
          .eq("user_id", user.id)
          .not("engagement_metrics", "is", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (campaignData?.engagement_metrics) {
          const metrics = typeof campaignData.engagement_metrics === 'string' 
            ? JSON.parse(campaignData.engagement_metrics)
            : campaignData.engagement_metrics;
          
          if (metrics.totalViews !== undefined) {
            setHasExistingData(true);
            setFormData({
              ...formData,
              engagementMetrics: metrics
            });
          }
        }
      } catch (error) {
        console.error("Error fetching metrics:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
  }, []);

  const updateMetric = (key: keyof typeof formData.engagementMetrics, value: number) => {
    setFormData({
      ...formData,
      engagementMetrics: {
        ...formData.engagementMetrics,
        [key]: value
      }
    });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <Label className="text-base font-semibold">Engagement Metrics</Label>
        </div>
        <p className="text-sm text-muted-foreground">
          {hasExistingData 
            ? "Your metrics have been auto-filled from your profile. Feel free to update them."
            : "Add your engagement metrics to make your pitches more compelling. These will be available for AI to reference."}
        </p>
      </div>

      {/* Include in AI Emails Toggle */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Label htmlFor="include-metrics" className="font-medium cursor-pointer">
              Include metrics in AI-generated emails
            </Label>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>When enabled, AI will naturally incorporate your impressive metrics into email pitches to add credibility.</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <Switch
            id="include-metrics"
            checked={formData.includeEngagementMetrics}
            onCheckedChange={(checked) => setFormData({ ...formData, includeEngagementMetrics: checked })}
          />
        </div>
      </Card>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Eye className="h-4 w-4" />
            <Label htmlFor="totalViews" className="text-sm font-medium">Total Content Views</Label>
          </div>
          <Input
            id="totalViews"
            type="number"
            value={formData.engagementMetrics.totalViews || ""}
            onChange={(e) => updateMetric("totalViews", parseInt(e.target.value) || 0)}
            placeholder="e.g., 500000"
            className="text-lg font-semibold"
          />
          <p className="text-xs text-muted-foreground">Combined views across all platforms</p>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Percent className="h-4 w-4" />
            <Label htmlFor="avgEngagement" className="text-sm font-medium">Avg Engagement Rate</Label>
          </div>
          <div className="relative">
            <Input
              id="avgEngagement"
              type="number"
              step="0.1"
              value={formData.engagementMetrics.avgEngagement || ""}
              onChange={(e) => updateMetric("avgEngagement", parseFloat(e.target.value) || 0)}
              placeholder="e.g., 4.5"
              className="text-lg font-semibold pr-8"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
          </div>
          <p className="text-xs text-muted-foreground">Average engagement across content</p>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4" />
            <Label htmlFor="brandsWorkedWith" className="text-sm font-medium">Brands Worked With</Label>
          </div>
          <Input
            id="brandsWorkedWith"
            type="number"
            value={formData.engagementMetrics.brandsWorkedWith || ""}
            onChange={(e) => updateMetric("brandsWorkedWith", parseInt(e.target.value) || 0)}
            placeholder="e.g., 15"
            className="text-lg font-semibold"
          />
          <p className="text-xs text-muted-foreground">Number of brand collaborations</p>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileText className="h-4 w-4" />
            <Label htmlFor="contentPieces" className="text-sm font-medium">Content Pieces Created</Label>
          </div>
          <Input
            id="contentPieces"
            type="number"
            value={formData.engagementMetrics.contentPieces || ""}
            onChange={(e) => updateMetric("contentPieces", parseInt(e.target.value) || 0)}
            placeholder="e.g., 50"
            className="text-lg font-semibold"
          />
          <p className="text-xs text-muted-foreground">Total content pieces for brands</p>
        </Card>
      </div>

      {/* Tip */}
      <div className="p-4 bg-muted/50 rounded-lg border">
        <p className="text-sm text-muted-foreground">
          <strong className="text-foreground">Pro tip:</strong> Including impressive metrics in your pitches can significantly increase response rates. Focus on your strongest numbers—even one standout metric can make your pitch more credible.
        </p>
      </div>
    </div>
  );
};

export default CampaignEngagementMetrics;
