// Millie Memory Schema Types
// Comprehensive memory structure for long-term creator understanding

export interface MillieProfileData {
  primary_niche: string;
  secondary_niches: string[];
  platforms: string[];
  country: string;
  languages: string[];
  average_views: number | null;
  average_engagement_rate: number | null;
  portfolio_links: string[];
  experience_level: 'beginner' | 'intermediate' | 'advanced';
}

export interface MilliePreferences {
  minimum_project_rate: number | null;
  preferred_currency: string;
  accepts_gifted_collabs: boolean;
  comfort_with_negotiation: 'low' | 'medium' | 'high';
  tone_preference_toward_brands: 'blunt' | 'confident_polite' | 'ultra_professional';
  max_turnaround_days_without_rush_fee: number;
  will_do_whitelisting: boolean;
  wants_strong_boundaries_reminders: boolean;
}

export interface BaseRates {
  short_form_video?: {
    organic_only: number;
    with_30_day_ads?: number;
  };
  ugc_photo?: {
    organic_only: number;
  };
}

export interface RateFloor {
  short_form_video?: number;
  photo?: number;
  bundle_minimum?: number;
}

export interface HistoricAcceptedRate {
  date: string;
  project_type: string;
  deliverables: number;
  total_rate: number;
  brand_size: 'small' | 'mid' | 'enterprise';
  usage_rights: string;
  brand_name?: string;
}

export interface MilliePricingProfile {
  last_updated: string;
  base_rates: BaseRates;
  rate_floor: RateFloor;
  historic_accepted_rates: HistoricAcceptedRate[];
  rate_drift_notes: string;
}

export interface NegotiationSession {
  date: string;
  brand_name: string;
  situation: string;
  millie_advice_followed: boolean;
  outcome: string;
}

export interface MillieNegotiationProfile {
  risk_tolerance: 'low' | 'medium' | 'high';
  walks_away_when_disrespected: boolean;
  historical_patterns: {
    accepts_first_offer_too_often: boolean;
    drops_rate_under_pressure: boolean;
    forgets_to_charge_for_usage: boolean;
  };
  coaching_focus: string[];
  recent_sessions: NegotiationSession[];
}

export interface MillieUsageRightsPosition {
  organic_included_by_default: boolean;
  ad_usage_always_extra: boolean;
  default_ad_durations_offered: number[];
  perpetual_usage_policy: 'never' | 'only_with_heavy_buyout';
  whitelisting_policy: 'free' | 'paid_only';
  notes: string;
}

export interface BrandDeal {
  date: string;
  scope: string;
  rate: number;
  usage_rights: string;
  payment_terms: string;
  paid_on_time: boolean;
}

export interface BrandHistoryEntry {
  brand_id: string;
  brand_name: string;
  type: string;
  size: 'small' | 'mid' | 'enterprise';
  source: 'inbound' | 'outreach';
  last_contact: string;
  past_deals: BrandDeal[];
  reliability_score: number;
  notes: string;
}

export interface MillieContractRiskProfile {
  default_risk_tolerance: 'low' | 'medium' | 'high';
  auto_flag_phrases: string[];
  user_specific_red_flags: string[];
  legal_advice_disclaimer_acknowledged: boolean;
}

export interface PlatformSpecificProfile {
  average_view_count?: number;
  best_performing_hook_type?: string;
  best_video_length_seconds?: number;
}

export interface MillieContentProfile {
  style_keywords: string[];
  strengths: string[];
  weaknesses: string[];
  platform_specific: {
    tiktok?: PlatformSpecificProfile;
    instagram?: PlatformSpecificProfile;
    youtube?: PlatformSpecificProfile;
  };
  millie_coaching_focus: string[];
}

export interface MillieGoals {
  income_target_monthly: number | null;
  target_brand_types: string[];
  no_longer_accepts: string[];
  learning_focus: string[];
  timeline: {
    target_income_by?: string;
  };
}

export interface MillieSystemMeta {
  created_at: string;
  last_session_at: string;
  update_rules: {
    update_pricing_profile_on: string[];
    update_negotiation_profile_on: string[];
    update_brand_history_on: string[];
  };
}

// Combined full memory structure
export interface MillieMemory {
  id?: string;
  user_id: string;
  // Legacy flat fields (still maintained for backward compatibility)
  niche?: string;
  specialties?: string[];
  rate_floor?: number;
  rate_ceiling?: number;
  strengths?: string[];
  brands_worked_with?: string[];
  target_industries?: string[];
  communication_tone?: string;
  accepts_gifted_deals?: boolean;
  follower_count?: number;
  // New JSONB memory fields
  profile_data: MillieProfileData;
  preferences: MilliePreferences;
  pricing_profile: MilliePricingProfile;
  negotiation_profile: MillieNegotiationProfile;
  usage_rights_position: MillieUsageRightsPosition;
  brand_history: BrandHistoryEntry[];
  contract_risk_profile: MillieContractRiskProfile;
  content_profile: MillieContentProfile;
  goals: MillieGoals;
  system_meta: MillieSystemMeta;
}

// Default values for initializing new profiles
export const defaultMillieProfileData: MillieProfileData = {
  primary_niche: '',
  secondary_niches: [],
  platforms: [],
  country: '',
  languages: ['en'],
  average_views: null,
  average_engagement_rate: null,
  portfolio_links: [],
  experience_level: 'intermediate',
};

export const defaultMilliePreferences: MilliePreferences = {
  minimum_project_rate: null,
  preferred_currency: 'USD',
  accepts_gifted_collabs: false,
  comfort_with_negotiation: 'medium',
  tone_preference_toward_brands: 'confident_polite',
  max_turnaround_days_without_rush_fee: 7,
  will_do_whitelisting: true,
  wants_strong_boundaries_reminders: true,
};

export const defaultMilliePricingProfile: MilliePricingProfile = {
  last_updated: new Date().toISOString(),
  base_rates: {
    short_form_video: { organic_only: 200, with_30_day_ads: 350 },
    ugc_photo: { organic_only: 50 },
  },
  rate_floor: { short_form_video: 150, photo: 30, bundle_minimum: 300 },
  historic_accepted_rates: [],
  rate_drift_notes: '',
};

export const defaultMillieNegotiationProfile: MillieNegotiationProfile = {
  risk_tolerance: 'medium',
  walks_away_when_disrespected: true,
  historical_patterns: {
    accepts_first_offer_too_often: false,
    drops_rate_under_pressure: false,
    forgets_to_charge_for_usage: false,
  },
  coaching_focus: [],
  recent_sessions: [],
};

export const defaultMillieUsageRightsPosition: MillieUsageRightsPosition = {
  organic_included_by_default: true,
  ad_usage_always_extra: true,
  default_ad_durations_offered: [30, 60, 90],
  perpetual_usage_policy: 'only_with_heavy_buyout',
  whitelisting_policy: 'paid_only',
  notes: '',
};

export const defaultMillieContractRiskProfile: MillieContractRiskProfile = {
  default_risk_tolerance: 'low',
  auto_flag_phrases: ['in perpetuity', 'work for hire', 'unlimited usage', 'royalty free', 'full ownership'],
  user_specific_red_flags: [],
  legal_advice_disclaimer_acknowledged: false,
};

export const defaultMillieContentProfile: MillieContentProfile = {
  style_keywords: [],
  strengths: [],
  weaknesses: [],
  platform_specific: {},
  millie_coaching_focus: [],
};

export const defaultMillieGoals: MillieGoals = {
  income_target_monthly: null,
  target_brand_types: [],
  no_longer_accepts: [],
  learning_focus: [],
  timeline: {},
};

export const defaultMillieSystemMeta: MillieSystemMeta = {
  created_at: new Date().toISOString(),
  last_session_at: new Date().toISOString(),
  update_rules: {
    update_pricing_profile_on: ['deal_accepted', 'user_confirms_new_minimum_rate'],
    update_negotiation_profile_on: ['user_ignores_advice', 'user_reports_outcome'],
    update_brand_history_on: ['each_new_brand_message', 'each_contract_analysis'],
  },
};
