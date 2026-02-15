import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Target } from "lucide-react";

interface CampaignAudienceProps {
  formData: any;
  setFormData: (data: any) => void;
}

const CampaignAudience = ({ formData, setFormData }: CampaignAudienceProps) => {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <Label htmlFor="targetBrands">
            Target Brand Count <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground mt-1">
            How many brands should we target in your selected categories?
          </p>
        </div>

        <div className="flex items-center gap-4 p-6 rounded-lg bg-gradient-hero/20 border border-primary/20">
          <Target className="h-12 w-12 text-primary" />
          <div className="flex-1">
            <Input
              id="targetBrands"
              type="number"
              value={formData.targetBrandsCount}
              onChange={(e) => setFormData({ ...formData, targetBrandsCount: parseInt(e.target.value) || 50 })}
              min={10}
              max={1000}
              className="text-2xl h-14 text-center font-bold"
            />
            <p className="text-sm text-muted-foreground mt-2 text-center">
              Number of brands (10-1,000)
            </p>
          </div>
        </div>

        <div className="p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">What happens next?</h4>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li>• AI will identify decision-makers at {formData.targetBrandsCount} brands in your categories</li>
            <li>• Personalized emails will be sent using your template</li>
            <li>• Automated follow-ups will nurture leads until deals close</li>
            <li>• You'll track everything in your deal pipeline</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default CampaignAudience;
