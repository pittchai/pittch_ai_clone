// Centralized pricing configuration for all subscription plans
// Update values here to reflect them across Subscribe, Subscription, and PricingCard components

export type Plan = "growth" | "pro" | "starter";
export type BillingInterval = "monthly" | "annual";

export interface PlanPricing {
  monthly: number;
  annual: number;
  annualMonthly: number;
  annualSavings: number;
  promoMonthly: number;
  promoAnnualMonthly: number;
}

export interface PlanLimits {
  contacts: number;
  emails: number;
  aiCredits: number;
  dailyLimit: number;
}

export interface PlanDetails {
  name: string;
  tagline: string;
  pricing: PlanPricing;
  limits: PlanLimits;
  features: string[];
  isPopular?: boolean;
}

// Current promotion configuration
export const PROMO_CONFIG = {
  code: "BRANDDEALS",
  discountPercent: 20,
  isActive: true,
  bannerText: "20% off your first month with code BRANDDEALS",
};

// Base prices (before any discounts)
const BASE_PRICES = {
  starter: {
    monthly: 35,
    annual: 294, // Same as growth
  },
  growth: {
    monthly: 35,
    annual: 294, // 30% off monthly ($35 * 12 * 0.7)
  },
  pro: {
    monthly: 95,
    annual: 798, // 30% off monthly ($95 * 12 * 0.7)
  },
};

// Calculate derived pricing values
const calculatePlanPricing = (plan: "growth" | "pro" | "starter"): PlanPricing => {
  const base = BASE_PRICES[plan];
  const discountMultiplier = (100 - PROMO_CONFIG.discountPercent) / 100;
  
  return {
    monthly: base.monthly,
    annual: base.annual,
    annualMonthly: Number((base.annual / 12).toFixed(2)),
    annualSavings: Number((base.monthly * 12 - base.annual).toFixed(2)),
    promoMonthly: Number((base.monthly * discountMultiplier).toFixed(2)),
    promoAnnualMonthly: Number((base.annual / 12 * discountMultiplier).toFixed(2)),
  };
};

// Plan limits (Jan 2026 update - increased limits)
export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  starter: {
    contacts: 1000,
    emails: 1000,
    aiCredits: 500,
    dailyLimit: 100,
  },
  growth: {
    contacts: 1000,
    emails: 1000,
    aiCredits: 500,
    dailyLimit: 100,
  },
  pro: {
    contacts: 3000,
    emails: 3000,
    aiCredits: 1500,
    dailyLimit: 100,
  },
};

// Starter trial limits (first 72 hours - STRICTLY enforced)
export const STARTER_TRIAL_LIMITS: PlanLimits = {
  contacts: 10,
  emails: 10,
  aiCredits: 10,
  dailyLimit: 10,
};

// Plan features
// Starter plan features (for /get-started page)
export const STARTER_FEATURES = [
  `Find ${PLAN_LIMITS.starter.contacts.toLocaleString()} contacts per month`,
  `Send ${PLAN_LIMITS.starter.emails.toLocaleString()} email pitches per month`,
  `${PLAN_LIMITS.starter.aiCredits} AI credits per month`,
  "3-day free trial to explore",
  "View decision-maker contact details",
  "Unlimited AI Pitch generation",
  "Automated Brand outreach",
  "Deal pipeline tracking",
];

export const GROWTH_FEATURES = [
  `Find ${PLAN_LIMITS.growth.contacts.toLocaleString()} contacts per month`,
  `Send ${PLAN_LIMITS.growth.emails.toLocaleString()} email pitches per month`,
  `${PLAN_LIMITS.growth.aiCredits} AI credits per month`,
  "One content category",
  "View decision-maker contact details",
  "Unlimited AI Pitch generation",
  "Automated Brand outreach",
  "Deal pipeline tracking",
];

export const PRO_FEATURES = [
  `Find ${PLAN_LIMITS.pro.contacts.toLocaleString()} contacts per month`,
  `Send ${PLAN_LIMITS.pro.emails.toLocaleString()} email pitches per month`,
  `${PLAN_LIMITS.pro.aiCredits.toLocaleString()} AI credits per month`,
  "Multiple content categories",
  "View decision-maker contact details",
  "Unlimited AI Pitch generation",
  "Automated Brand outreach",
  "Multi-step email sequences",
  "Deal pipeline tracking",
];

// Complete plan configurations
export const PLANS: Record<Plan, PlanDetails> = {
  starter: {
    name: "Starter",
    tagline: "3-day trial to explore",
    pricing: calculatePlanPricing("starter"),
    limits: PLAN_LIMITS.starter,
    features: STARTER_FEATURES,
    isPopular: false,
  },
  growth: {
    name: "Growth",
    tagline: "Perfect for getting started",
    pricing: calculatePlanPricing("growth"),
    limits: PLAN_LIMITS.growth,
    features: GROWTH_FEATURES,
    isPopular: false,
  },
  pro: {
    name: "Pro",
    tagline: "Perfect for Scaling",
    pricing: calculatePlanPricing("pro"),
    limits: PLAN_LIMITS.pro,
    features: PRO_FEATURES,
    isPopular: true,
  },
};

// Helper functions
export const getDisplayPrice = (
  plan: Plan,
  interval: BillingInterval,
  includePromo: boolean = true
): number => {
  const pricing = PLANS[plan].pricing;
  
  if (interval === "monthly") {
    return includePromo && PROMO_CONFIG.isActive ? pricing.promoMonthly : pricing.monthly;
  }
  return includePromo && PROMO_CONFIG.isActive ? pricing.promoAnnualMonthly : pricing.annualMonthly;
};

export const getOriginalPrice = (plan: Plan, interval: BillingInterval): number => {
  const pricing = PLANS[plan].pricing;
  return interval === "monthly" ? pricing.monthly : pricing.annualMonthly;
};

export const getAnnualTotal = (plan: Plan, includePromo: boolean = true): number => {
  const pricing = PLANS[plan].pricing;
  if (includePromo && PROMO_CONFIG.isActive) {
    return Number((pricing.promoAnnualMonthly * 12).toFixed(0));
  }
  return pricing.annual;
};

export const getPromoNote = (plan: Plan, interval: BillingInterval): string => {
  const pricing = PLANS[plan].pricing;
  if (interval === "monthly") {
    return `for your first month, then $${pricing.monthly}/mo`;
  }
  return `Save 30% vs monthly`;
};
