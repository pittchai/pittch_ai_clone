import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Video, Film, Camera, Images, Smartphone, FileText } from "lucide-react";

interface CampaignPricingProps {
  formData: any;
  setFormData: (data: any) => void;
}

const PRICING_TYPES = [
  { id: "short_video", name: "Short Video (15-60s)", icon: Video },
  { id: "long_video", name: "Long Video (1-5min)", icon: Film },
  { id: "single_photo", name: "Single Photo", icon: Camera },
  { id: "photo_set", name: "Photo Set (5-10)", icon: Images },
  { id: "story_post", name: "Story Post", icon: Smartphone },
  { id: "blog_post", name: "Blog Post", icon: FileText }
];

const CampaignPricing = ({ formData, setFormData }: CampaignPricingProps) => {
  const handlePriceChange = (typeId: string, value: string) => {
    const pricing = { ...formData.pricing, [typeId]: parseFloat(value) || 0 };
    setFormData({ ...formData, pricing });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <Label>
            Pricing Configuration <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">Set your rates for different content types</p>
        </div>

        <div className="space-y-3">
          {PRICING_TYPES.map((type) => {
            const Icon = type.icon;
            return (
              <div
                key={type.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 rounded-lg border border-border bg-background hover:border-primary/50 transition-colors"
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground shrink-0" />
                  <p className="font-medium text-sm sm:text-base">{type.name}</p>
                </div>
                <div className="flex items-center gap-2 ml-8 sm:ml-auto">
                  <span className="text-muted-foreground">$</span>
                  <Input
                    type="number"
                    value={formData.pricing[type.id] || 0}
                    onChange={(e) => handlePriceChange(type.id, e.target.value)}
                    className="w-24 sm:w-32"
                    min={0}
                    step={50}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CampaignPricing;
