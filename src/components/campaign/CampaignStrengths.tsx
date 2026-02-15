import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Lightbulb, Trophy, Target, Star, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CreatorStrengths {
  uniqueApproach: string;
  pastResults: string;
  nicheExpertise: string;
  contentDifferentiator: string;
}

interface CampaignStrengthsProps {
  formData: {
    creatorStrengths: CreatorStrengths;
  };
  setFormData: (data: any) => void;
}

const STRENGTH_FIELDS = [
  {
    key: "uniqueApproach" as keyof CreatorStrengths,
    label: "Unique Approach",
    icon: Lightbulb,
    placeholder: "e.g., I blend humor with product education to make even complex products feel approachable and shareable...",
    description: "What makes your content creation style unique?",
    maxLength: 300,
  },
  {
    key: "pastResults" as keyof CreatorStrengths,
    label: "Notable Results",
    icon: Trophy,
    placeholder: "e.g., My last 3 brand videos averaged 500K+ views and drove 15% conversion for the brand's summer launch...",
    description: "Share achievements or results from previous brand work",
    maxLength: 300,
  },
  {
    key: "nicheExpertise" as keyof CreatorStrengths,
    label: "Niche Expertise",
    icon: Target,
    placeholder: "e.g., Deep knowledge of skincare ingredients and routines, with a loyal audience that trusts my honest reviews...",
    description: "Specific areas of expertise relevant to brands",
    maxLength: 300,
  },
  {
    key: "contentDifferentiator" as keyof CreatorStrengths,
    label: "Content Differentiator",
    icon: Star,
    placeholder: "e.g., Cinema-quality production with professional lighting and editing, while maintaining authentic, relatable storytelling...",
    description: "What sets your content apart from others?",
    maxLength: 300,
  },
];

const CampaignStrengths = ({ formData, setFormData }: CampaignStrengthsProps) => {
  const [loading, setLoading] = useState(true);
  const [hasExistingData, setHasExistingData] = useState(false);

  // Try to fetch strengths from most recent campaign
  useEffect(() => {
    const fetchStrengths = async () => {
      setLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Get from most recent campaign
        const { data: campaignData } = await supabase
          .from("campaigns")
          .select("creator_strengths")
          .eq("user_id", user.id)
          .not("creator_strengths", "is", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (campaignData?.creator_strengths) {
          const strengths = typeof campaignData.creator_strengths === 'string' 
            ? JSON.parse(campaignData.creator_strengths)
            : campaignData.creator_strengths;
          
          // Check if any field has content
          const hasContent = Object.values(strengths).some((v) => v && String(v).trim().length > 0);
          
          if (hasContent) {
            setHasExistingData(true);
            setFormData({
              ...formData,
              creatorStrengths: {
                uniqueApproach: strengths.uniqueApproach || "",
                pastResults: strengths.pastResults || "",
                nicheExpertise: strengths.nicheExpertise || "",
                contentDifferentiator: strengths.contentDifferentiator || "",
              }
            });
          }
        }
      } catch (error) {
        console.error("Error fetching strengths:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStrengths();
  }, []);

  const updateStrength = (key: keyof CreatorStrengths, value: string) => {
    setFormData({
      ...formData,
      creatorStrengths: {
        ...formData.creatorStrengths,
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
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Label className="text-base font-semibold">My Strengths</Label>
          <span className="text-sm text-muted-foreground font-normal">(optional)</span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-4 w-4 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>These personal selling points help AI write more compelling, personalized pitches that highlight what makes you unique.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="text-sm text-muted-foreground">
          {hasExistingData 
            ? "Your strengths have been carried over from your previous campaign. Update them as needed."
            : "Tell us what makes you stand out. AI will use this to craft more compelling, personalized pitches."}
        </p>
      </div>

      {/* Strength Fields */}
      <div className="space-y-4">
        {STRENGTH_FIELDS.map((field) => {
          const Icon = field.icon;
          const value = formData.creatorStrengths[field.key] || "";
          const charCount = value.length;
          
          return (
            <Card key={field.key} className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  <Label htmlFor={field.key} className="font-medium">{field.label}</Label>
                </div>
                <span className={`text-xs ${charCount > field.maxLength * 0.9 ? 'text-amber-500' : 'text-muted-foreground'}`}>
                  {charCount}/{field.maxLength}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{field.description}</p>
              <Textarea
                id={field.key}
                value={value}
                onChange={(e) => updateStrength(field.key, e.target.value)}
                placeholder={field.placeholder}
                maxLength={field.maxLength}
                className="min-h-[80px] resize-none"
              />
            </Card>
          );
        })}
      </div>

      {/* Tip */}
      <div className="p-4 bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg border border-primary/20">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-primary mt-0.5" />
          <div>
            <p className="font-medium text-sm mb-1">How AI uses your strengths</p>
            <p className="text-sm text-muted-foreground">
              When generating personalized pitches, AI will weave these selling points naturally into your emails. The more specific you are, the more compelling your pitches will be.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CampaignStrengths;
