import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import {
  MillieMemory,
  MillieProfileData,
  MilliePreferences,
  MilliePricingProfile,
  MillieNegotiationProfile,
  MillieUsageRightsPosition,
  BrandHistoryEntry,
  MillieContractRiskProfile,
  MillieContentProfile,
  MillieGoals,
  HistoricAcceptedRate,
  NegotiationSession,
  defaultMillieProfileData,
  defaultMilliePreferences,
  defaultMilliePricingProfile,
  defaultMillieNegotiationProfile,
  defaultMillieUsageRightsPosition,
  defaultMillieContractRiskProfile,
  defaultMillieContentProfile,
  defaultMillieGoals,
  defaultMillieSystemMeta,
} from '@/types/millieMemory';

// Helper to safely parse JSONB with defaults
function parseWithDefault<T>(data: unknown, defaultValue: T): T {
  if (!data || typeof data !== 'object' || Object.keys(data).length === 0) {
    return defaultValue;
  }
  return { ...defaultValue, ...data } as T;
}

// Helper to cast typed objects to Json for Supabase
function toJson<T>(data: T): Json {
  return data as unknown as Json;
}

export class MillieMemoryManager {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  // Read the full memory profile
  async getFullMemory(): Promise<MillieMemory | null> {
    const { data, error } = await supabase
      .from('millie_profiles' as any)
      .select('*')
      .eq('user_id', this.userId)
      .maybeSingle();

    if (error || !data) {
      console.error('Error fetching Millie memory:', error);
      return null;
    }
    
    const profileData = data as any;

    // Parse JSONB fields with defaults
    const memory: MillieMemory = {
      id: profileData.id,
      user_id: profileData.user_id,
      niche: profileData.niche ?? undefined,
      specialties: profileData.specialties ?? undefined,
      rate_floor: profileData.rate_floor ?? undefined,
      rate_ceiling: profileData.rate_ceiling ?? undefined,
      strengths: profileData.strengths ?? undefined,
      brands_worked_with: profileData.brands_worked_with ?? undefined,
      target_industries: profileData.target_industries ?? undefined,
      communication_tone: profileData.communication_tone ?? undefined,
      accepts_gifted_deals: profileData.accepts_gifted_deals ?? undefined,
      follower_count: profileData.follower_count ?? undefined,
      profile_data: parseWithDefault(profileData.profile_data, defaultMillieProfileData),
      preferences: parseWithDefault(profileData.preferences, defaultMilliePreferences),
      pricing_profile: parseWithDefault(profileData.pricing_profile, defaultMilliePricingProfile),
      negotiation_profile: parseWithDefault(profileData.negotiation_profile, defaultMillieNegotiationProfile),
      usage_rights_position: parseWithDefault(profileData.usage_rights_position, defaultMillieUsageRightsPosition),
      brand_history: Array.isArray(profileData.brand_history) ? profileData.brand_history as unknown as BrandHistoryEntry[] : [],
      contract_risk_profile: parseWithDefault(profileData.contract_risk_profile, defaultMillieContractRiskProfile),
      content_profile: parseWithDefault(profileData.content_profile, defaultMillieContentProfile),
      goals: parseWithDefault(profileData.goals, defaultMillieGoals),
      system_meta: parseWithDefault(profileData.system_meta, defaultMillieSystemMeta),
    };
    return memory;
  }

  // Update profile data
  async updateProfileData(profileData: Partial<MillieProfileData>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated = { ...memory.profile_data, ...profileData };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ profile_data: updated, updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Update preferences
  async updatePreferences(preferences: Partial<MilliePreferences>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated = { ...memory.preferences, ...preferences };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ preferences: updated, updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Update pricing profile
  async updatePricingProfile(pricingProfile: Partial<MilliePricingProfile>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MilliePricingProfile = { 
      ...memory.pricing_profile, 
      ...pricingProfile,
      last_updated: new Date().toISOString(),
    };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ pricing_profile: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Record a new accepted deal
  async recordAcceptedDeal(deal: HistoricAcceptedRate): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updatedRates = [...memory.pricing_profile.historic_accepted_rates, deal];
    return this.updatePricingProfile({ historic_accepted_rates: updatedRates });
  }

  // Update negotiation profile
  async updateNegotiationProfile(negotiationProfile: Partial<MillieNegotiationProfile>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MillieNegotiationProfile = { ...memory.negotiation_profile, ...negotiationProfile };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ negotiation_profile: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Record a negotiation session
  async recordNegotiationSession(session: NegotiationSession): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const recentSessions = [session, ...memory.negotiation_profile.recent_sessions].slice(0, 20);
    return this.updateNegotiationProfile({ recent_sessions: recentSessions });
  }

  // Update usage rights position
  async updateUsageRightsPosition(position: Partial<MillieUsageRightsPosition>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MillieUsageRightsPosition = { ...memory.usage_rights_position, ...position };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ usage_rights_position: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Add or update brand in history
  async upsertBrandHistory(brand: BrandHistoryEntry): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const existingIndex = memory.brand_history.findIndex(b => 
      b.brand_name.toLowerCase() === brand.brand_name.toLowerCase()
    );

    let updatedHistory: BrandHistoryEntry[];
    if (existingIndex >= 0) {
      updatedHistory = [...memory.brand_history];
      updatedHistory[existingIndex] = {
        ...updatedHistory[existingIndex],
        ...brand,
        past_deals: [...(updatedHistory[existingIndex].past_deals || []), ...(brand.past_deals || [])],
      };
    } else {
      updatedHistory = [...memory.brand_history, brand];
    }

    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ brand_history: toJson(updatedHistory), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Find brand in history
  findBrandInHistory(brandName: string): BrandHistoryEntry | undefined {
    return undefined; // Need to call getFullMemory first in actual use
  }

  async getBrandHistory(brandName?: string): Promise<BrandHistoryEntry[]> {
    const memory = await this.getFullMemory();
    if (!memory) return [];
    
    if (brandName) {
      const brand = memory.brand_history.find(b => 
        b.brand_name.toLowerCase() === brandName.toLowerCase()
      );
      return brand ? [brand] : [];
    }
    return memory.brand_history;
  }

  // Update contract risk profile
  async updateContractRiskProfile(riskProfile: Partial<MillieContractRiskProfile>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MillieContractRiskProfile = { ...memory.contract_risk_profile, ...riskProfile };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ contract_risk_profile: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Update content profile
  async updateContentProfile(contentProfile: Partial<MillieContentProfile>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MillieContentProfile = { ...memory.content_profile, ...contentProfile };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ content_profile: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Update goals
  async updateGoals(goals: Partial<MillieGoals>): Promise<boolean> {
    const memory = await this.getFullMemory();
    if (!memory) return false;

    const updated: MillieGoals = { ...memory.goals, ...goals };
    const { error } = await supabase
      .from('millie_profiles' as any)
      .update({ goals: toJson(updated), updated_at: new Date().toISOString() })
      .eq('user_id', this.userId);

    return !error;
  }

  // Update last session timestamp
  async touchSession(): Promise<void> {
    await supabase
      .from('millie_profiles' as any)
      .update({ 
        system_meta: { last_session_at: new Date().toISOString() },
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', this.userId);
  }

  // Build context string for AI prompts
  async buildContextForAI(mode: 'negotiation' | 'contract' | 'content' | 'chat'): Promise<string> {
    const memory = await this.getFullMemory();
    if (!memory) return '';

    const sections: string[] = [];

    // Always include basic profile
    sections.push(`## CREATOR MEMORY (use this to personalize advice)\n`);
    
    // Profile basics
    const profile = memory.profile_data;
    sections.push(`### Creator Profile
- Niche: ${profile.primary_niche || memory.niche || 'Not specified'}
- Secondary niches: ${profile.secondary_niches?.join(', ') || 'None'}
- Experience level: ${profile.experience_level}
- Platforms: ${profile.platforms?.join(', ') || 'Not specified'}
- Followers: ${memory.follower_count || 'Unknown'}
- Average views: ${profile.average_views || 'Unknown'}
- Engagement rate: ${profile.average_engagement_rate ? `${profile.average_engagement_rate}%` : 'Unknown'}`);

    // Preferences
    const prefs = memory.preferences;
    sections.push(`### Preferences
- Minimum project rate: ${prefs.minimum_project_rate ? `$${prefs.minimum_project_rate}` : 'Not set'}
- Accepts gifted collabs: ${prefs.accepts_gifted_collabs ? 'Yes' : 'No'}
- Negotiation comfort: ${prefs.comfort_with_negotiation}
- Tone toward brands: ${prefs.tone_preference_toward_brands}
- Max turnaround without rush fee: ${prefs.max_turnaround_days_without_rush_fee} days
- Will do whitelisting: ${prefs.will_do_whitelisting ? 'Yes (for fee)' : 'No'}
- Wants boundary reminders: ${prefs.wants_strong_boundaries_reminders ? 'Yes' : 'No'}`);

    // Pricing profile (especially for negotiation mode)
    if (mode === 'negotiation' || mode === 'chat') {
      const pricing = memory.pricing_profile;
      sections.push(`### Pricing Profile
- Rate floor (video): ${pricing.rate_floor.short_form_video ? `$${pricing.rate_floor.short_form_video}` : 'Not set'}
- Rate floor (photo): ${pricing.rate_floor.photo ? `$${pricing.rate_floor.photo}` : 'Not set'}
- Bundle minimum: ${pricing.rate_floor.bundle_minimum ? `$${pricing.rate_floor.bundle_minimum}` : 'Not set'}
- Base video rate (organic): ${pricing.base_rates.short_form_video?.organic_only ? `$${pricing.base_rates.short_form_video.organic_only}` : 'Not set'}
- Base video rate (30-day ads): ${pricing.base_rates.short_form_video?.with_30_day_ads ? `$${pricing.base_rates.short_form_video.with_30_day_ads}` : 'Not set'}
- Rate drift notes: ${pricing.rate_drift_notes || 'None'}`);

      // Last accepted rates
      if (pricing.historic_accepted_rates.length > 0) {
        const recent = pricing.historic_accepted_rates.slice(-3);
        sections.push(`### Recent Accepted Deals
${recent.map(r => `- ${r.date}: ${r.project_type} for $${r.total_rate} (${r.deliverables} deliverables, ${r.usage_rights})`).join('\n')}`);
      }
    }

    // Negotiation profile
    if (mode === 'negotiation' || mode === 'chat') {
      const neg = memory.negotiation_profile;
      sections.push(`### Negotiation Patterns
- Risk tolerance: ${neg.risk_tolerance}
- Walks away when disrespected: ${neg.walks_away_when_disrespected ? 'Yes' : 'No'}
- Accepts first offer too often: ${neg.historical_patterns.accepts_first_offer_too_often ? 'YES - coach harder' : 'No'}
- Drops rate under pressure: ${neg.historical_patterns.drops_rate_under_pressure ? 'YES - remind to hold firm' : 'No'}
- Forgets to charge for usage: ${neg.historical_patterns.forgets_to_charge_for_usage ? 'YES - always remind about usage fees' : 'No'}
- Coaching focus: ${neg.coaching_focus.length > 0 ? neg.coaching_focus.join(', ') : 'General guidance'}`);
    }

    // Usage rights position
    if (mode === 'negotiation' || mode === 'contract') {
      const rights = memory.usage_rights_position;
      sections.push(`### Usage Rights Position
- Organic included by default: ${rights.organic_included_by_default ? 'Yes' : 'No'}
- Ad usage always extra: ${rights.ad_usage_always_extra ? 'Yes' : 'No'}
- Ad durations offered: ${rights.default_ad_durations_offered.join(', ')} days
- Perpetual usage policy: ${rights.perpetual_usage_policy}
- Whitelisting policy: ${rights.whitelisting_policy}
- Notes: ${rights.notes || 'None'}`);
    }

    // Contract risk profile
    if (mode === 'contract') {
      const risk = memory.contract_risk_profile;
      sections.push(`### Contract Risk Tolerance
- Default risk tolerance: ${risk.default_risk_tolerance}
- User-specific red flags: ${risk.user_specific_red_flags.length > 0 ? risk.user_specific_red_flags.join(', ') : 'Standard flags only'}`);
    }

    // Content profile
    if (mode === 'content') {
      const content = memory.content_profile;
      sections.push(`### Content Profile
- Style keywords: ${content.style_keywords.join(', ') || 'Not defined'}
- Strengths: ${content.strengths.join(', ') || 'Not analyzed yet'}
- Weaknesses: ${content.weaknesses.join(', ') || 'Not analyzed yet'}
- Coaching focus: ${content.millie_coaching_focus.join(', ') || 'General improvement'}`);
    }

    // Goals (always helpful context)
    const goals = memory.goals;
    if (goals.income_target_monthly || goals.target_brand_types.length > 0) {
      sections.push(`### Creator Goals
- Monthly income target: ${goals.income_target_monthly ? `$${goals.income_target_monthly}` : 'Not set'}
- Target brand types: ${goals.target_brand_types.join(', ') || 'All'}
- No longer accepts: ${goals.no_longer_accepts.join(', ') || 'None specified'}
- Learning focus: ${goals.learning_focus.join(', ') || 'General growth'}`);
    }

    return sections.join('\n\n');
  }
}

// Factory function for easy instantiation
export function createMillieMemoryManager(userId: string): MillieMemoryManager {
  return new MillieMemoryManager(userId);
}
