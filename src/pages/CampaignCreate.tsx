import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Check } from "lucide-react";
import { toast } from "sonner";
import CampaignBasicInfo from "@/components/campaign/CampaignBasicInfo";
import CampaignPricing from "@/components/campaign/CampaignPricing";
import CampaignEngagementMetrics from "@/components/campaign/CampaignEngagementMetrics";
import CampaignStrengths from "@/components/campaign/CampaignStrengths";
import { useSubscription } from "@/hooks/useSubscription";
import { markChecklistComplete } from "@/components/onboarding/OnboardingChecklist";

const STEPS = [
  { id: 1, name: "Basic Info" },
  { id: 2, name: "Pricing" },
  { id: 3, name: "Metrics" },
  { id: 4, name: "My Strengths" },
];

interface CreatorStrengths {
  uniqueApproach: string;
  pastResults: string;
  nicheExpertise: string;
  contentDifferentiator: string;
}

interface EngagementMetrics {
  totalViews: number;
  avgEngagement: number;
  brandsWorkedWith: number;
  contentPieces: number;
}

const CampaignCreate = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const { canUseMultipleCategories, plan } = useSubscription();
  const [existingCampaigns, setExistingCampaigns] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    name: "",
    selectedCategories: [] as string[],
    dealMinValue: 500,
    dealMaxValue: 5000,
    contentTypes: [] as string[],
    pricing: {} as Record<string, number>,
    targetBrandsCount: 50,
    // Engagement metrics
    engagementMetrics: {
      totalViews: 0,
      avgEngagement: 0,
      brandsWorkedWith: 0,
      contentPieces: 0,
    } as EngagementMetrics,
    includeEngagementMetrics: false,
    // Creator strengths
    creatorStrengths: {
      uniqueApproach: "",
      pastResults: "",
      nicheExpertise: "",
      contentDifferentiator: "",
    } as CreatorStrengths,
  });

  useEffect(() => {
    const fetchProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      setProfile(data);
    };
    fetchProfile();
  }, []);

  useEffect(() => {
    const fetchExistingCampaigns = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: campaignsData } = await supabase
        .from("campaigns")
        .select("id, selected_categories, category")
        .eq("user_id", user.id);

      setExistingCampaigns(campaignsData || []);
    };
    fetchExistingCampaigns();
  }, []);

  const handleNext = () => {
    if (currentStep === 1 && (!formData.name || formData.selectedCategories.length === 0)) {
      toast.error("Please fill in campaign name and select at least one category");
      return;
    }

    // For Growth/Starter plan users, validate category limits
    const isRestrictedPlan = ["growth", "starter", "starter_growth", "starter_pro"].includes(plan || "");
    if (currentStep === 1 && isRestrictedPlan) {
      // Restricted plans: only one category per campaign
      if (formData.selectedCategories.length > 1) {
        toast.error("Your plan allows only one category per campaign. Upgrade to Pro for multiple categories.");
        return;
      }

      // Get all unique categories from existing campaigns
      const existingCategories = new Set<string>();
      existingCampaigns.forEach((campaign) => {
        if (campaign.selected_categories && campaign.selected_categories.length > 0) {
          campaign.selected_categories.forEach((cat: string) => existingCategories.add(cat));
        } else if (campaign.category) {
          existingCategories.add(campaign.category);
        }
      });

      // Check if adding new categories would exceed the limit of 2 total unique categories
      const newCategories = new Set([...existingCategories, ...formData.selectedCategories]);
      if (newCategories.size > 2) {
        toast.error(
          "Your plan allows maximum 2 unique categories across all campaigns. You already have 2 categories. Upgrade to Pro for unlimited categories.",
        );
        return;
      }
    }

    if (currentStep < 4) setCurrentStep(currentStep + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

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
      const isRestrictedPlan = ["growth", "starter", "starter_growth", "starter_pro"].includes(plan || "");

      // Validate campaign and category limits for restricted plan users
      if (isRestrictedPlan) {
        // Restricted plans: only one category per campaign
        if (formData.selectedCategories.length > 1) {
          toast.error("Your plan allows only one category per campaign. Upgrade to Pro for multiple categories.");
          setLoading(false);
          return;
        }

        // Check campaign count limit
        if (existingCampaigns.length >= campaignLimit) {
          toast.error(`Your plan allows maximum ${campaignLimit} campaigns. Upgrade to Pro for unlimited campaigns.`);
          setLoading(false);
          return;
        }

        // Get all unique categories from existing campaigns
        const existingCategories = new Set<string>();
        existingCampaigns.forEach((campaign) => {
          if (campaign.selected_categories && campaign.selected_categories.length > 0) {
            campaign.selected_categories.forEach((cat: string) => existingCategories.add(cat));
          } else if (campaign.category) {
            existingCategories.add(campaign.category);
          }
        });

        // Check if adding new categories would exceed the limit of 2 total unique categories
        const newCategories = new Set([...existingCategories, ...formData.selectedCategories]);
        if (newCategories.size > 2) {
          toast.error(
            "Your plan allows maximum 2 unique categories across all campaigns. You already have 2 categories. Upgrade to Pro for unlimited categories.",
          );
          setLoading(false);
          return;
        }
      }

      // Create campaign (without email fields - those come later)
      const { data: campaign, error: campaignError } = await supabase
        .from("campaigns")
        .insert([
          {
            user_id: user.id,
            name: formData.name,
            category: formData.selectedCategories[0],
            selected_categories: formData.selectedCategories,
            deal_min_value: formData.dealMinValue,
            deal_max_value: formData.dealMaxValue,
            content_types: formData.contentTypes,
            target_brands_count: formData.targetBrandsCount,
            include_engagement_metrics: formData.includeEngagementMetrics,
            engagement_metrics: JSON.parse(JSON.stringify(formData.engagementMetrics)),
            creator_strengths: JSON.parse(JSON.stringify(formData.creatorStrengths)),
            status: "active",
          },
        ])
        .select()
        .single();

      if (campaignError) throw campaignError;

      // Save pricing
      const pricingEntries = Object.entries(formData.pricing)
        .filter(([_, rate]) => rate > 0)
        .map(([type, rate]) => ({
          campaign_id: campaign.id,
          content_type: type,
          rate: rate,
        }));

      if (pricingEntries.length > 0) {
        await supabase.from("campaign_pricing").insert(pricingEntries);
      }

      // Sync engagement metrics back to profile (so Settings stays in sync)
      if (formData.engagementMetrics.totalViews > 0 || 
          formData.engagementMetrics.avgEngagement > 0 ||
          formData.engagementMetrics.brandsWorkedWith > 0 ||
          formData.engagementMetrics.contentPieces > 0) {
        await supabase
          .from("profiles")
          .update({
            total_views: formData.engagementMetrics.totalViews,
            avg_engagement_rate: formData.engagementMetrics.avgEngagement,
            brands_worked_with: formData.engagementMetrics.brandsWorkedWith,
            content_pieces: formData.engagementMetrics.contentPieces,
          })
          .eq("id", user.id);
      }

      // Mark checklist item as complete
      markChecklistComplete('create_campaign');

      toast.success("Campaign created successfully!");
      navigate(`/campaigns/${campaign.id}`);
    } catch (error: any) {
      console.error("Campaign creation error:", error);
      toast.error(error.message || "Failed to create campaign");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate("/campaigns")}>
            <ArrowLeft className="mr-2 h-5 w-5" />
            Back to Dashboard
          </Button>
        </div>

        <div>
          <h1 className="text-4xl font-bold mb-2">Create New Campaign</h1>
          <p className="text-muted-foreground">Set up your automated UGC deal acquisition campaign</p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-between">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div
                  className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-semibold transition-all ${
                    step.id < currentStep
                      ? "bg-green-500 text-white"
                      : step.id === currentStep
                        ? "bg-primary text-primary-foreground shadow-glow-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {step.id < currentStep ? <Check className="h-5 w-5 sm:h-6 sm:w-6" /> : step.id}
                </div>
                <span className={`text-xs sm:text-sm mt-2 text-center ${step.id === currentStep ? "font-semibold" : ""}`}>
                  {step.name}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-1 mx-2 sm:mx-4 transition-all ${step.id < currentStep ? "bg-green-500" : "bg-border"}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <Card className="p-6 sm:p-8 bg-card/50 backdrop-blur border-border/50">
          {currentStep === 1 && (
            <CampaignBasicInfo
              formData={formData}
              setFormData={setFormData}
              profile={profile}
              canUseMultipleCategories={canUseMultipleCategories}
            />
          )}
          {currentStep === 2 && <CampaignPricing formData={formData} setFormData={setFormData} />}
          {currentStep === 3 && <CampaignEngagementMetrics formData={formData} setFormData={setFormData} />}
          {currentStep === 4 && <CampaignStrengths formData={formData} setFormData={setFormData} />}
        </Card>

        {/* Navigation */}
        <div className="flex justify-between">
          <Button variant="outline" onClick={handlePrevious} disabled={currentStep === 1}>
            <ArrowLeft className="mr-2 h-5 w-5" />
            Previous
          </Button>
          {currentStep < 4 ? (
            <Button className="bg-gradient-primary shadow-glow-primary" onClick={handleNext}>
              Next Step
            </Button>
          ) : (
            <Button className="bg-gradient-primary shadow-glow-primary" onClick={handleSubmit} disabled={loading}>
              {loading ? "Creating..." : "Create Campaign"}
            </Button>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CampaignCreate;
