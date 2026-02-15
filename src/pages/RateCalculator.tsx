import { useState, useRef } from "react";
import { Calculator, DollarSign, TrendingUp, Zap, Loader2, Video, Image, Users } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { showAICreditError, showRateLimitError } from "@/hooks/useAICreditsError";

interface RateResult {
  currency: string;
  per_video_rate: number;
  per_photo_rate: number;
  social_posting_premium: number;
  base_content_rate: number;
  minimum_viable_rate: number;
  standard_recommended_rate: number;
  premium_rights_rate: number;
  usage_rights_fee_total: number;
  usage_rights_breakdown: {
    organic_only_fee: number;
    "30_day_ads_fee": number;
    "60_day_ads_fee": number;
    "90_day_ads_fee": number;
    perpetual_ads_fee: number;
    whitelisting_fee: number;
  };
  suggested_counter_offer: number;
  assumptions: {
    industry_pricing_level: string;
    deliverable_complexity: string;
    brand_size_multiplier: number;
    location_multiplier: number;
    engagement_multiplier: number;
    ad_usage_multiplier: number;
    follower_multiplier: number;
    social_posting_multiplier: number;
  };
  explanation: string;
}

const industries = [
  "beauty", "skincare", "fitness", "finance", "saas", "food", 
  "home", "fashion", "tech", "health", "travel", "gaming"
];

const usageRightsOptions = [
  { value: "organic only 30 days", label: "Organic Only (30 days)" },
  { value: "organic plus ad usage 30 days", label: "Organic + Ads (30 days)" },
  { value: "organic plus ad usage 60 days", label: "Organic + Ads (60 days)" },
  { value: "organic plus ad usage 90 days", label: "Organic + Ads (90 days)" },
  { value: "perpetual ads", label: "Perpetual Ads" },
  { value: "full buyout", label: "Full Buyout" },
];

const brandSizes = [
  { value: "startup", label: "Startup" },
  { value: "small d2c brand", label: "Small D2C Brand" },
  { value: "mid sized brand", label: "Mid-Sized Brand" },
  { value: "enterprise", label: "Enterprise" },
  { value: "global brand", label: "Global Brand" },
];

const regions = [
  { value: "United States", currency: "USD" },
  { value: "Canada", currency: "CAD" },
  { value: "United Kingdom", currency: "GBP" },
  { value: "Europe", currency: "EUR" },
  { value: "South America", currency: "USD" },
  { value: "Asia", currency: "USD" },
  { value: "Africa", currency: "USD" },
  { value: "Russia", currency: "RUB" },
  { value: "Middle-East", currency: "USD" },
];

const currencies = ["USD", "EUR", "GBP", "CAD", "AUD", "RUB"];

const RateCalculator = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<RateResult | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  
  const [formData, setFormData] = useState({
    followers: "",
    views: "",
    engagement_rate: "",
    num_videos: "",
    num_photos: "",
    will_post_on_social: false,
    industry: "",
    usage_rights: "",
    ad_usage_duration_days: "0",
    creator_location: "",
    brand_size: "",
    currency: "USD",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const numVideos = parseInt(formData.num_videos) || 0;
    const numPhotos = parseInt(formData.num_photos) || 0;
    
    if (!formData.views || !formData.engagement_rate || !formData.industry || 
        (numVideos === 0 && numPhotos === 0) || !formData.usage_rights || 
        !formData.creator_location || !formData.brand_size) {
      toast.error("Please fill in all required fields and add at least one deliverable");
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('calculate-rate', {
        body: {
          followers: parseInt(formData.followers) || 0,
          views: parseInt(formData.views),
          engagement_rate: parseFloat(formData.engagement_rate),
          num_videos: numVideos,
          num_photos: numPhotos,
          will_post_on_social: formData.will_post_on_social,
          industry: formData.industry,
          usage_rights: formData.usage_rights,
          ad_usage_duration_days: parseInt(formData.ad_usage_duration_days),
          creator_location: formData.creator_location,
          brand_size: formData.brand_size,
          currency: formData.currency,
        },
      });

      if (error) throw error;
      
      setResult(data);
      toast.success("Rate calculated successfully!");
      
      // Scroll to results section
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (error: any) {
      console.error('Error calculating rate:', error);
      // Check for AI credit errors
      if (error?.message?.toLowerCase().includes('credit') || error?.message?.toLowerCase().includes('exhausted')) {
        showAICreditError();
      } else if (error?.message?.toLowerCase().includes('rate limit')) {
        showRateLimitError();
      } else {
        toast.error(error.message || "Failed to calculate rate");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    const symbols: Record<string, string> = {
      USD: "$", GBP: "£", EUR: "€", CAD: "C$", AUD: "A$", RUB: "₽"
    };
    return `${symbols[result?.currency || formData.currency] || "$"}${amount.toLocaleString()}`;
  };

  const numVideos = parseInt(formData.num_videos) || 0;
  const numPhotos = parseInt(formData.num_photos) || 0;

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">
            AI Rate Calculator
          </h1>
          <p className="text-sm sm:text-base text-gray-600">
            Calculate fair pricing for your UGC deals so you never undercharge
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-4 sm:gap-8">
          {/* Form */}
          <Card className="bg-white border-gray-200 rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Calculator className="h-5 w-5 text-primary" />
                Deal Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Creator Stats Section */}
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Creator Stats</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="followers" className="text-gray-700">Followers</Label>
                      <Input
                        id="followers"
                        type="number"
                        placeholder="e.g., 50000"
                        value={formData.followers}
                        onChange={(e) => setFormData({ ...formData, followers: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="views" className="text-gray-700">Avg Views</Label>
                      <Input
                        id="views"
                        type="number"
                        placeholder="e.g., 10000"
                        value={formData.views}
                        onChange={(e) => setFormData({ ...formData, views: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="engagement" className="text-gray-700">Eng. Rate %</Label>
                      <Input
                        id="engagement"
                        type="number"
                        step="0.1"
                        placeholder="e.g., 4.5"
                        value={formData.engagement_rate}
                        onChange={(e) => setFormData({ ...formData, engagement_rate: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Deliverables Section */}
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Deliverables</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="numVideos" className="text-gray-700 flex items-center gap-2">
                        <Video className="h-4 w-4" />
                        Number of Videos
                      </Label>
                      <Input
                        id="numVideos"
                        type="number"
                        min="0"
                        placeholder="e.g., 3"
                        value={formData.num_videos}
                        onChange={(e) => setFormData({ ...formData, num_videos: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numPhotos" className="text-gray-700 flex items-center gap-2">
                        <Image className="h-4 w-4" />
                        Number of Photos
                      </Label>
                      <Input
                        id="numPhotos"
                        type="number"
                        min="0"
                        placeholder="e.g., 5"
                        value={formData.num_photos}
                        onChange={(e) => setFormData({ ...formData, num_photos: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-primary" />
                      <div>
                        <Label htmlFor="postOnSocial" className="text-gray-900 font-medium">Post on my social media</Label>
                        <p className="text-xs text-gray-500">Higher rate if you'll post content to your audience</p>
                      </div>
                    </div>
                    <Switch
                      id="postOnSocial"
                      checked={formData.will_post_on_social}
                      onCheckedChange={(checked) => setFormData({ ...formData, will_post_on_social: checked })}
                    />
                  </div>
                </div>

                {/* Brand & Rights Section */}
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Brand & Rights</h3>
                  <div className="space-y-2">
                    <Label className="text-gray-700">Industry</Label>
                    <Select value={formData.industry} onValueChange={(v) => setFormData({ ...formData, industry: v })}>
                      <SelectTrigger className="bg-white border-gray-200">
                        <SelectValue placeholder="Select industry" />
                      </SelectTrigger>
                      <SelectContent>
                        {industries.map((ind) => (
                          <SelectItem key={ind} value={ind} className="capitalize">
                            {ind.charAt(0).toUpperCase() + ind.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-gray-700">Usage Rights</Label>
                      <Select value={formData.usage_rights} onValueChange={(v) => setFormData({ ...formData, usage_rights: v })}>
                        <SelectTrigger className="bg-white border-gray-200">
                          <SelectValue placeholder="Select rights" />
                        </SelectTrigger>
                        <SelectContent>
                          {usageRightsOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="adDays" className="text-gray-700">Ad Usage Days</Label>
                      <Input
                        id="adDays"
                        type="number"
                        placeholder="0"
                        value={formData.ad_usage_duration_days}
                        onChange={(e) => setFormData({ ...formData, ad_usage_duration_days: e.target.value })}
                        className="bg-white border-gray-200"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-gray-700">Brand Size</Label>
                    <Select value={formData.brand_size} onValueChange={(v) => setFormData({ ...formData, brand_size: v })}>
                      <SelectTrigger className="bg-white border-gray-200">
                        <SelectValue placeholder="Select size" />
                      </SelectTrigger>
                      <SelectContent>
                        {brandSizes.map((size) => (
                          <SelectItem key={size.value} value={size.value}>
                            {size.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Location & Currency Section */}
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Location & Currency</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-gray-700">Region</Label>
                      <Select 
                        value={formData.creator_location} 
                        onValueChange={(v) => {
                          const region = regions.find(r => r.value === v);
                          setFormData({ 
                            ...formData, 
                            creator_location: v,
                            currency: region?.currency || "USD"
                          });
                        }}
                      >
                        <SelectTrigger className="bg-white border-gray-200">
                          <SelectValue placeholder="Select region" />
                        </SelectTrigger>
                        <SelectContent>
                          {regions.map((region) => (
                            <SelectItem key={region.value} value={region.value}>
                              {region.value}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-gray-700">Currency</Label>
                      <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v })}>
                        <SelectTrigger className="bg-white border-gray-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {currencies.map((curr) => (
                            <SelectItem key={curr} value={curr}>
                              {curr}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-full h-12"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Calculating...
                    </>
                  ) : (
                    <>
                      <Calculator className="h-4 w-4 mr-2" />
                      Calculate My Rate
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Results */}
          <div ref={resultsRef} className="space-y-6">
            {!result && !isLoading && (
              <Card className="bg-white border-gray-200 rounded-2xl">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                    <DollarSign className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Ready to Calculate
                  </h3>
                  <p className="text-gray-600 max-w-sm">
                    Fill in your deal details and we'll calculate fair pricing based on industry standards
                  </p>
                </CardContent>
              </Card>
            )}

            {isLoading && (
              <Card className="bg-white border-gray-200 rounded-2xl">
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <Loader2 className="h-12 w-12 text-[#FF69B4] animate-spin mb-4" />
                  <p className="text-gray-600">Analyzing your deal...</p>
                </CardContent>
              </Card>
            )}

            {result && (
              <>
                {/* Rate Tiers */}
                <Card className="bg-white border-gray-200 rounded-2xl overflow-hidden">
                  <CardHeader className="bg-gray-900 text-white">
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-[#FF69B4]" />
                      Recommended Rates
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="grid grid-cols-3 divide-x divide-gray-200">
                      <div className="p-4 text-center">
                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Minimum</p>
                        <p className="text-xl font-bold text-gray-900">
                          {formatCurrency(result.minimum_viable_rate)}
                        </p>
                      </div>
                      <div className="p-4 text-center bg-[#FF69B4]/5">
                        <p className="text-xs text-[#FF69B4] uppercase tracking-wide mb-1 font-medium">Recommended</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {formatCurrency(result.standard_recommended_rate)}
                        </p>
                      </div>
                      <div className="p-4 text-center">
                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Premium</p>
                        <p className="text-xl font-bold text-gray-900">
                          {formatCurrency(result.premium_rights_rate)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Per-Deliverable Rates */}
                <Card className="bg-white border-gray-200 rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-gray-900 text-base">Per-Deliverable Rates</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {numVideos > 0 && (
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <Video className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-600">Rate per Video</span>
                        </div>
                        <span className="font-medium text-gray-900">{formatCurrency(result.per_video_rate)}</span>
                      </div>
                    )}
                    {numPhotos > 0 && (
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <Image className="h-4 w-4 text-gray-500" />
                          <span className="text-gray-600">Rate per Photo</span>
                        </div>
                        <span className="font-medium text-gray-900">{formatCurrency(result.per_photo_rate)}</span>
                      </div>
                    )}
                    {result.social_posting_premium > 0 && (
                      <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-[#FF69B4]" />
                          <span className="text-gray-600">Social Posting Premium</span>
                        </div>
                        <span className="font-medium text-[#FF69B4]">+{formatCurrency(result.social_posting_premium)}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Breakdown */}
                <Card className="bg-white border-gray-200 rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-gray-900 text-base">Rate Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Base Content Rate</span>
                      <span className="font-medium text-gray-900">{formatCurrency(result.base_content_rate)}</span>
                    </div>
                    {result.social_posting_premium > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Social Posting Premium</span>
                        <span className="font-medium text-gray-900">+{formatCurrency(result.social_posting_premium)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-gray-600">Usage Rights Fee</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_fee_total)}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-3 flex justify-between">
                      <span className="text-gray-600">Counter Offer Suggestion</span>
                      <span className="font-semibold text-[#FF69B4]">{formatCurrency(result.suggested_counter_offer)}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Usage Rights Breakdown */}
                <Card className="bg-white border-gray-200 rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-gray-900 text-base">Usage Rights Pricing</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Organic Only</span>
                      <span className="font-medium text-gray-900">{formatCurrency(result.usage_rights_breakdown.organic_only_fee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">30-Day Ads</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_breakdown["30_day_ads_fee"])}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">60-Day Ads</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_breakdown["60_day_ads_fee"])}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">90-Day Ads</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_breakdown["90_day_ads_fee"])}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Perpetual Ads</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_breakdown.perpetual_ads_fee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Whitelisting</span>
                      <span className="font-medium text-gray-900">+{formatCurrency(result.usage_rights_breakdown.whitelisting_fee)}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Assumptions */}
                <Card className="bg-white border-gray-200 rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-gray-900 text-base">AI Analysis</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Industry Level</span>
                        <span className="font-medium text-gray-900 capitalize">{result.assumptions.industry_pricing_level}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Complexity</span>
                        <span className="font-medium text-gray-900 capitalize">{result.assumptions.deliverable_complexity}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Brand Size ×</span>
                        <span className="font-medium text-gray-900">{result.assumptions.brand_size_multiplier}x</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Location ×</span>
                        <span className="font-medium text-gray-900">{result.assumptions.location_multiplier}x</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Follower ×</span>
                        <span className="font-medium text-gray-900">{result.assumptions.follower_multiplier}x</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Social Post ×</span>
                        <span className="font-medium text-gray-900">{result.assumptions.social_posting_multiplier}x</span>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-gray-200">
                      <p className="text-sm text-gray-600 leading-relaxed">{result.explanation}</p>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default RateCalculator;
