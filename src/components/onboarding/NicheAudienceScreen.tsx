import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ArrowRight, Check } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface NicheAudienceScreenProps {
  onContinue: (data: { industries: string[]; followerCount: string }) => void;
  initialData?: { industries: string[]; followerCount: string };
}

const industryOptions = [
  "Beauty & Cosmetics",
  "Fashion & Apparel",
  "Food & Beverage",
  "Health & Wellness",
  "Home & Lifestyle",
  "Tech & Gaming",
  "Travel & Hospitality",
  "Finance & Business",
  "Entertainment",
  "Education",
];

const followerCountOptions = [
  { value: "under_1k", label: "Under 1K" },
  { value: "1k_10k", label: "1K - 10K" },
  { value: "10k_50k", label: "10K - 50K" },
  { value: "50k_100k", label: "50K - 100K" },
  { value: "100k_500k", label: "100K - 500K" },
  { value: "500k_1m", label: "500K - 1M" },
  { value: "1m_plus", label: "1M+" },
];

export const NicheAudienceScreen = ({ onContinue, initialData }: NicheAudienceScreenProps) => {
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>(initialData?.industries || []);
  const [followerCount, setFollowerCount] = useState(initialData?.followerCount || "");

  const isComplete = selectedIndustries.length > 0 && followerCount;

  const toggleIndustry = (industry: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(industry)
        ? prev.filter((i) => i !== industry)
        : [...prev, industry]
    );
  };

  const handleContinue = () => {
    if (isComplete) {
      onContinue({ industries: selectedIndustries, followerCount });
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="text-center mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
          Almost Done! 🎯
        </h2>
        <p className="text-muted-foreground">
          Tell us about your niche and audience
        </p>
      </div>

      <Card className="p-6 border border-border bg-card space-y-6">
        {/* Industries - Multi-select */}
        <div className="space-y-3">
          <Label className="text-foreground">What industries do you create content for?</Label>
          <p className="text-sm text-muted-foreground">Select all that apply</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {industryOptions.map((industry) => {
              const isSelected = selectedIndustries.includes(industry);
              return (
                <button
                  key={industry}
                  type="button"
                  onClick={() => toggleIndustry(industry)}
                  className={`relative p-3 rounded-lg border-2 transition-all duration-200 text-center text-sm hover:scale-[1.02] active:scale-[0.98] ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-primary/50 hover:bg-primary/5 bg-background"
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-1.5 right-1.5">
                      <Check className="h-3.5 w-3.5 text-primary" />
                    </div>
                  )}
                  <span className={`font-medium whitespace-nowrap ${isSelected ? "text-foreground" : "text-muted-foreground"}`}>
                    {industry}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Follower Count - Dropdown */}
        <div className="space-y-3">
          <Label className="text-foreground">What's your follower count?</Label>
          <Select value={followerCount} onValueChange={setFollowerCount}>
            <SelectTrigger className="h-12 bg-background">
              <SelectValue placeholder="Select your follower range" />
            </SelectTrigger>
            <SelectContent 
              className="z-[9999] bg-background border border-border shadow-lg"
              position="popper"
              sideOffset={4}
            >
              {followerCountOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          onClick={handleContinue}
          size="lg"
          className="w-full h-12 text-base rounded-full bg-primary hover:bg-primary/90"
          disabled={!isComplete}
        >
          Complete Setup
          <ArrowRight className="ml-2 h-5 w-5" />
        </Button>
      </Card>
    </div>
  );
};
