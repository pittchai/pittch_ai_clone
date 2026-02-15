import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, ArrowRight, Star } from "lucide-react";

export interface PricingFeature {
  icon: string;
  title: string;
  description: string;
}

export interface PricingLimit {
  label: string;
  value: string;
}

interface PricingCardProps {
  name: string;
  tagline?: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  annualTotalPrice: number;
  annualSavings: number;
  billingInterval: "monthly" | "annual";
  features: PricingFeature[];
  limits: PricingLimit[];
  isPopular?: boolean;
  isLoading?: boolean;
  onGetStarted: () => void;
  variant?: "primary" | "outline";
  // Promotional pricing props
  promoPrice?: number;
  promoLabel?: string;
  promoNote?: string;
  // Custom CTA text
  ctaText?: string;
}

export const PricingCard = ({
  name,
  tagline,
  monthlyPrice,
  annualMonthlyPrice,
  annualTotalPrice,
  annualSavings,
  billingInterval,
  features,
  limits,
  isPopular = false,
  isLoading = false,
  onGetStarted,
  variant = "outline",
  promoPrice,
  promoLabel,
  promoNote,
  ctaText = "Get Started",
}: PricingCardProps) => {
  const currentPrice = billingInterval === "monthly" ? monthlyPrice : annualMonthlyPrice;
  const isPrimary = variant === "primary";
  const hasPromo = promoPrice !== undefined;

  return (
    <Card
      className={`relative p-6 sm:p-8 bg-white transition-all ${
        isPopular
          ? "border-2 border-primary shadow-lg"
          : "border-2 border-gray-200 hover:border-primary/50"
      }`}
    >
      {/* Popular badge */}
      {isPopular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
            <Star className="h-3 w-3" />
            MOST POPULAR
          </span>
        </div>
      )}

      {/* Plan name and tagline */}
      <div className="mb-4">
        <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">{name}</h3>
        {tagline && <p className="text-sm text-gray-500">{tagline}</p>}
      </div>

      {/* Pricing */}
      <div className="mb-6">
        {hasPromo ? (
          <>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xl text-gray-400 line-through">
                ${billingInterval === "annual" ? annualTotalPrice.toFixed(2) : monthlyPrice.toFixed(2)}
              </span>
              <span className="text-4xl sm:text-5xl font-bold text-gray-900">${promoPrice.toFixed(2)}</span>
              {promoLabel && (
                <span className="inline-block bg-primary text-white text-xs font-bold px-2 py-1 rounded-full">
                  {promoLabel}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-1">per {billingInterval === "monthly" ? "month" : "year"}</p>
            {promoNote && (
              <p className="text-xs text-gray-500 mt-1.5">{promoNote}</p>
            )}
          </>
        ) : (
          <>
            <div className="flex items-baseline gap-1">
              {billingInterval === "annual" && (
                <span className="text-lg text-gray-400 line-through mr-1">${monthlyPrice}</span>
              )}
              <span className="text-4xl sm:text-5xl font-bold text-gray-900">${currentPrice.toFixed(2)}</span>
            </div>
            <p className="text-sm text-gray-500 mt-1">per month</p>
            {billingInterval === "annual" && (
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-block bg-green-100 text-green-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                  30% off
                </span>
                <span className="text-xs text-gray-500">
                  ${annualTotalPrice}/year (save ${annualSavings.toFixed(0)})
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* CTA Button */}
      <Button
        onClick={onGetStarted}
        disabled={isLoading}
        className={`w-full h-12 text-base rounded-full mb-2 ${
          isPrimary
            ? "bg-primary hover:bg-primary/90 text-white"
            : "bg-gray-900 hover:bg-gray-800 text-white"
        }`}
      >
        {isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <>
            {ctaText}
            <ArrowRight className="ml-2 h-5 w-5" />
          </>
        )}
      </Button>
      <p className="text-center text-xs text-gray-500 mb-6">Cancel anytime.</p>

      {/* Divider */}
      <div className="border-t border-gray-100 my-6" />

      {/* Features list with emoji icons and descriptions */}
      <div className="space-y-4">
        {features.map((feature, index) => (
          <div key={index} className="flex gap-3">
            <span className="text-lg flex-shrink-0">{feature.icon}</span>
            <div>
              <p className="font-medium text-gray-900 text-sm">{feature.title}</p>
              <p className="text-xs text-gray-500 leading-relaxed">{feature.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly limits section */}
      <div className="mt-6 pt-6 border-t border-gray-100">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">📈</span>
          <p className="font-medium text-gray-900 text-sm">Monthly limits</p>
        </div>
        <ul className="space-y-1.5 pl-7">
          {limits.map((limit, index) => (
            <li key={index} className="text-sm text-gray-600 flex items-center gap-1">
              <span className="text-gray-400">•</span>
              <span>{limit.value} {limit.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
};

// Feature data for Growth plan
export const growthFeatures: PricingFeature[] = [
  {
    icon: "🧠",
    title: "Decision-maker access",
    description: "View verified brand decision-makers and direct contact details.",
  },
  {
    icon: "📤",
    title: "Automated outreach",
    description: "Send pitches from your connected Gmail and track replies.",
  },
  {
    icon: "🎨",
    title: "AI pitch generator",
    description: "Creates personalized brand pitch emails based on your niche and creator profile.",
  },
  {
    icon: "📊",
    title: "Deal tracking",
    description: "Track pitches, replies, and active deals in one pipeline.",
  },
  {
    icon: "🎯",
    title: "One content category",
    description: "AI is trained on one niche to keep outreach focused and relevant.",
  },
  {
    icon: "🧮",
    title: "AI rate calculator",
    description: "Instantly price UGC deals based on deliverables and usage rights.",
  },
  {
    icon: "📝",
    title: "AI contract analyzer",
    description: "Flags risky clauses and hidden usage traps before you sign.",
  },
  {
    icon: "🤝",
    title: "AI negotiation coach",
    description: "Guides you on how to counter offers and protect your value.",
  },
];

export const growthLimits: PricingLimit[] = [
  { label: "verified brand contacts", value: "1,000" },
  { label: "AI credits", value: "500" },
];

// Feature data for Pro plan
export const proFeatures: PricingFeature[] = [
  {
    icon: "🧠",
    title: "Decision-maker access",
    description: "Expanded access across multiple niches and brands.",
  },
  {
    icon: "📤",
    title: "Automated outreach",
    description: "Send pitches from your connected Gmail and track replies.",
  },
  {
    icon: "🔁",
    title: "Multi-step email sequences",
    description: "Automated AI-written follow-ups until brands respond.",
  },
  {
    icon: "🎨",
    title: "AI pitch generator",
    description: "Creates personalized brand pitch emails based on your niche and creator profile.",
  },
  {
    icon: "📊",
    title: "Deal tracking",
    description: "Track pitches, replies, and active deals in one pipeline.",
  },
  {
    icon: "🎯",
    title: "Multiple content categories",
    description: "Run outreach across multiple niches with AI optimized for each.",
  },
  {
    icon: "🧮",
    title: "AI rate calculator",
    description: "Instantly price UGC deals based on deliverables and usage rights.",
  },
  {
    icon: "📝",
    title: "AI contract analyzer",
    description: "Analyze more contracts without slowing down deal flow.",
  },
  {
    icon: "🤝",
    title: "AI negotiation coach",
    description: "Guides you on how to counter offers and protect your value.",
  },
];

export const proLimits: PricingLimit[] = [
  { label: "verified brand contacts", value: "3,000" },
  { label: "AI credits", value: "1,500" },
];

export default PricingCard;
