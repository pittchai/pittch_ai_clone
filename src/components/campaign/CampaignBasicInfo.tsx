import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Palette,
  ShoppingBag,
  Home,
  Coffee,
  Plane,
  Lock,
  PawPrint,
  Heart,
  Monitor,
  Briefcase,
  Store,
  Film,
  Utensils,
  Scissors,
  Laptop,
} from "lucide-react";
import { toast } from "sonner";

interface CampaignBasicInfoProps {
  formData: any;
  setFormData: (data: any) => void;
  profile: any;
  canUseMultipleCategories?: boolean;
}

const CATEGORIES = [
  { name: "Arts & Crafts", icon: Scissors },
  { name: "Beauty & Cosmetics", icon: Palette },
  { name: "Computer & Software", icon: Laptop },
  { name: "Entertainment", icon: Film },
  { name: "Fashion & Apparel", icon: ShoppingBag },
  { name: "Food & Beverage", icon: Coffee },
  { name: "Health & Wellness", icon: Heart },
  { name: "Home & Lifestyle", icon: Home },
  { name: "Pets", icon: PawPrint },
  { name: "Professional Services", icon: Briefcase },
  { name: "Restaurants", icon: Utensils },
  { name: "Retail", icon: Store },
  { name: "Technology", icon: Monitor },
  { name: "Travel & Hospitality", icon: Plane },
];

const CONTENT_TYPES = [
  { id: "video", name: "Video Content", description: "Short-form and long-form videos" },
  { id: "photo", name: "Photo Content", description: "Product photography and lifestyle shots" },
  { id: "stories", name: "Stories", description: "Instagram/Facebook stories" },
  { id: "reels", name: "Reels/TikToks", description: "Short vertical videos" },
  { id: "blog", name: "Blog Posts", description: "Written content and articles" },
  { id: "reviews", name: "Product Reviews", description: "Detailed product assessments" },
];

const CampaignBasicInfo = ({
  formData,
  setFormData,
  profile,
  canUseMultipleCategories = false,
}: CampaignBasicInfoProps) => {
  const toggleCategory = (category: string) => {
    const current = formData.selectedCategories;
    const isSelected = current.includes(category);

    // For Growth plan (canUseMultipleCategories = false), enforce single category selection
    if (!canUseMultipleCategories) {
      if (isSelected) {
        // Deselecting - allow it
        const updated = current.filter((c: string) => c !== category);
        setFormData({ ...formData, selectedCategories: updated });
      } else {
        // Selecting a new category - replace existing one if any
        if (current.length >= 1) {
          toast.error(
            "Growth plan allows only one category per campaign. Upgrade to Pro to select multiple categories.",
          );
          return;
        }
        // No category selected yet, allow selection
        setFormData({ ...formData, selectedCategories: [category] });
      }
      return;
    }

    // Pro plan: allow multiple categories (normal toggle behavior)
    const updated = isSelected ? current.filter((c: string) => c !== category) : [...current, category];
    setFormData({ ...formData, selectedCategories: updated });
  };

  const toggleContentType = (typeId: string) => {
    const current = formData.contentTypes;
    const updated = current.includes(typeId) ? current.filter((t: string) => t !== typeId) : [...current, typeId];
    setFormData({ ...formData, contentTypes: updated });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Label htmlFor="campaignName">
          Campaign Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="campaignName"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="e.g., Beauty Brand Outreach Q4 2025"
          maxLength={100}
        />
        <p className="text-sm text-muted-foreground">{formData.name.length}/100 characters</p>
      </div>

      <div className="space-y-4">
        <div>
          <Label>
            Target Categories <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">
            {canUseMultipleCategories
              ? "Select one or more categories to target"
              : "Select one category (upgrade to Pro for multiple categories)"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            const isSelected = formData.selectedCategories.includes(category.name);
            const isDisabled = !isSelected && !canUseMultipleCategories && formData.selectedCategories.length >= 1;

            return (
              <button
                key={category.name}
                onClick={() => {
                  if (!isDisabled) {
                    toggleCategory(category.name);
                  }
                }}
                disabled={isDisabled}
                className={`p-4 rounded-lg border-2 transition-all text-left ${
                  isSelected
                    ? "border-primary bg-primary/10"
                    : isDisabled
                      ? "border-border bg-muted/50 opacity-50 cursor-not-allowed"
                      : "border-border bg-background hover:border-primary/50 hover:scale-105"
                }`}
              >
                <div className="flex items-center gap-3">
                  {isDisabled ? (
                    <Lock className="h-6 w-6 text-muted-foreground" />
                  ) : (
                    <Icon className={`h-6 w-6 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                  )}
                  <span className="font-medium">{category.name}</span>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground">
          {formData.selectedCategories.length} {formData.selectedCategories.length === 1 ? "category" : "categories"}{" "}
          selected
          {!canUseMultipleCategories && formData.selectedCategories.length >= 1 && (
            <span className="text-primary ml-2">• Pro plan required for more</span>
          )}
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label>
            Deal Value Range <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">Set your target deal value range</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="minValue">Minimum Value</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="minValue"
                type="number"
                value={formData.dealMinValue}
                onChange={(e) => setFormData({ ...formData, dealMinValue: parseInt(e.target.value) || 0 })}
                className="pl-7"
                min={0}
              />
            </div>
            <p className="text-sm text-muted-foreground">${formData.dealMinValue.toLocaleString()}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="maxValue">Maximum Value</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input
                id="maxValue"
                type="number"
                value={formData.dealMaxValue}
                onChange={(e) => setFormData({ ...formData, dealMaxValue: parseInt(e.target.value) || 0 })}
                className="pl-7"
                min={0}
              />
            </div>
            <p className="text-sm text-muted-foreground">${formData.dealMaxValue.toLocaleString()}</p>
          </div>
        </div>
        <div className="p-3 bg-muted rounded-lg">
          <p className="text-sm">
            <span className="font-medium">Target Range:</span> ${formData.dealMinValue.toLocaleString()} - $
            {formData.dealMaxValue.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <Label>
            Content Types <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">Select the types of content you can create</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {CONTENT_TYPES.map((type) => {
            const isSelected = formData.contentTypes.includes(type.id);
            return (
              <button
                key={type.id}
                onClick={() => toggleContentType(type.id)}
                className={`p-4 rounded-lg border-2 transition-all text-left hover:scale-105 ${
                  isSelected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50"
                }`}
              >
                <div className="font-medium mb-1">{type.name}</div>
                <div className="text-sm text-muted-foreground">{type.description}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CampaignBasicInfo;
