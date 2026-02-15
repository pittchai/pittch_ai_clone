-- Add comprehensive JSONB memory columns to forq_profiles
-- These columns store the full memory schema for FORQ's long-term creator understanding

-- Profile - core creator identity
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS profile_data jsonb DEFAULT '{}';

-- Preferences - operational preferences
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS preferences jsonb DEFAULT '{}';

-- Pricing Profile - money baseline and history
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS pricing_profile jsonb DEFAULT '{}';

-- Negotiation Profile - behavioral patterns
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS negotiation_profile jsonb DEFAULT '{}';

-- Usage Rights Position - default stance on rights
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS usage_rights_position jsonb DEFAULT '{}';

-- Brand History - memory of brands dealt with
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS brand_history jsonb DEFAULT '[]';

-- Contract Risk Profile - paranoia level
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS contract_risk_profile jsonb DEFAULT '{}';

-- Content Profile - how they create
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS content_profile jsonb DEFAULT '{}';

-- Goals - what they're aiming for
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS goals jsonb DEFAULT '{}';

-- System Meta - how FORQ uses and updates memory
ALTER TABLE forq_profiles ADD COLUMN IF NOT EXISTS system_meta jsonb DEFAULT '{}';

-- Migrate existing flat column data into new JSONB structure
UPDATE forq_profiles SET
  profile_data = jsonb_build_object(
    'primary_niche', COALESCE(niche, ''),
    'secondary_niches', COALESCE(target_industries, '{}'),
    'platforms', '[]'::jsonb,
    'country', '',
    'languages', '["en"]'::jsonb,
    'average_views', null,
    'average_engagement_rate', null,
    'portfolio_links', '[]'::jsonb,
    'experience_level', 'intermediate'
  ),
  preferences = jsonb_build_object(
    'minimum_project_rate', rate_floor,
    'preferred_currency', 'USD',
    'accepts_gifted_collabs', COALESCE(accepts_gifted_deals, false),
    'comfort_with_negotiation', 'medium',
    'tone_preference_toward_brands', COALESCE(communication_tone, 'confident_polite'),
    'max_turnaround_days_without_rush_fee', 7,
    'will_do_whitelisting', true,
    'wants_strong_boundaries_reminders', true
  ),
  pricing_profile = jsonb_build_object(
    'last_updated', NOW(),
    'base_rates', jsonb_build_object(
      'short_form_video', jsonb_build_object('organic_only', COALESCE(rate_floor, 200), 'with_30_day_ads', COALESCE(rate_ceiling, 350)),
      'ugc_photo', jsonb_build_object('organic_only', 50)
    ),
    'rate_floor', jsonb_build_object('short_form_video', COALESCE(rate_floor, 150), 'photo', 30, 'bundle_minimum', 300),
    'historic_accepted_rates', '[]'::jsonb,
    'rate_drift_notes', ''
  ),
  negotiation_profile = jsonb_build_object(
    'risk_tolerance', 'medium',
    'walks_away_when_disrespected', true,
    'historical_patterns', jsonb_build_object(
      'accepts_first_offer_too_often', false,
      'drops_rate_under_pressure', false,
      'forgets_to_charge_for_usage', false
    ),
    'coaching_focus', '[]'::jsonb,
    'recent_sessions', '[]'::jsonb
  ),
  usage_rights_position = jsonb_build_object(
    'organic_included_by_default', true,
    'ad_usage_always_extra', true,
    'default_ad_durations_offered', '[30, 60, 90]'::jsonb,
    'perpetual_usage_policy', 'only_with_heavy_buyout',
    'whitelisting_policy', 'paid_only',
    'notes', ''
  ),
  content_profile = jsonb_build_object(
    'style_keywords', COALESCE(specialties, '{}'),
    'strengths', COALESCE(strengths, '{}'),
    'weaknesses', COALESCE(weaknesses, '{}'),
    'platform_specific', '{}'::jsonb,
    'forq_coaching_focus', '[]'::jsonb
  ),
  contract_risk_profile = jsonb_build_object(
    'default_risk_tolerance', 'low',
    'auto_flag_phrases', '["in perpetuity", "work for hire", "unlimited usage", "royalty free", "full ownership"]'::jsonb,
    'user_specific_red_flags', COALESCE(red_flags_to_watch, '{}'),
    'legal_advice_disclaimer_acknowledged', false
  ),
  goals = jsonb_build_object(
    'income_target_monthly', null,
    'target_brand_types', COALESCE(target_industries, '{}'),
    'no_longer_accepts', '[]'::jsonb,
    'learning_focus', '[]'::jsonb,
    'timeline', '{}'::jsonb
  ),
  system_meta = jsonb_build_object(
    'created_at', created_at,
    'last_session_at', updated_at,
    'update_rules', jsonb_build_object(
      'update_pricing_profile_on', '["deal_accepted", "user_confirms_new_minimum_rate"]'::jsonb,
      'update_negotiation_profile_on', '["user_ignores_advice", "user_reports_outcome"]'::jsonb,
      'update_brand_history_on', '["each_new_brand_message", "each_contract_analysis"]'::jsonb
    )
  )
WHERE profile_data = '{}' OR profile_data IS NULL;