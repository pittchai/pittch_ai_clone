import { useState, useEffect } from 'react';
import { Edit2, Save, X, User, DollarSign, Shield, FileText, Target, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { MillieMemory, MillieProfileData, MilliePreferences, MilliePricingProfile, MillieUsageRightsPosition, MillieGoals } from '@/types/millieMemory';
import {
  defaultMillieProfileData,
  defaultMilliePreferences,
  defaultMilliePricingProfile,
  defaultMillieUsageRightsPosition,
  defaultMillieGoals,
} from '@/types/millieMemory';

// Flexible profile type that works with both old and new schema
interface MillieProfileCardProps {
  profile: any | null;
  onProfileUpdate: (profile: any) => void;
}

export function MillieProfileCard({ profile, onProfileUpdate }: MillieProfileCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  
  // Form state for each section
  const [profileData, setProfileData] = useState<MillieProfileData>(profile?.profile_data || defaultMillieProfileData);
  const [preferences, setPreferences] = useState<MilliePreferences>(profile?.preferences || defaultMilliePreferences);
  const [pricingProfile, setPricingProfile] = useState<MilliePricingProfile>(profile?.pricing_profile || defaultMilliePricingProfile);
  const [usageRights, setUsageRights] = useState<MillieUsageRightsPosition>(profile?.usage_rights_position || defaultMillieUsageRightsPosition);
  const [goals, setGoals] = useState<MillieGoals>(profile?.goals || defaultMillieGoals);
  
  // Array input states
  const [newPlatform, setNewPlatform] = useState('');
  const [newNiche, setNewNiche] = useState('');
  const [newBrandType, setNewBrandType] = useState('');

  useEffect(() => {
    if (profile) {
      setProfileData(profile.profile_data || defaultMillieProfileData);
      setPreferences(profile.preferences || defaultMilliePreferences);
      setPricingProfile(profile.pricing_profile || defaultMilliePricingProfile);
      setUsageRights(profile.usage_rights_position || defaultMillieUsageRightsPosition);
      setGoals(profile.goals || defaultMillieGoals);
    }
  }, [profile]);

  const handleSave = async () => {
    if (!profile?.user_id) return;
    
    setIsSaving(true);
    try {
      // Cast to unknown first for Supabase compatibility
      const updateData = {
        profile_data: profileData as unknown,
        preferences: preferences as unknown,
        pricing_profile: pricingProfile as unknown,
        usage_rights_position: usageRights as unknown,
        goals: goals as unknown,
        // Also update legacy flat fields for backward compatibility
        niche: profileData.primary_niche,
        rate_floor: pricingProfile.rate_floor.short_form_video,
        rate_ceiling: pricingProfile.base_rates.short_form_video?.with_30_day_ads,
        accepts_gifted_deals: preferences.accepts_gifted_collabs,
        communication_tone: preferences.tone_preference_toward_brands,
        target_industries: profileData.secondary_niches,
        updated_at: new Date().toISOString(),
      };

      if (profile.id) {
        const { error } = await supabase
          .from('millie_profiles' as any)
          .update(updateData as any)
          .eq('id', profile.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('millie_profiles' as any)
          .insert({ ...updateData, user_id: profile.user_id } as any)
          .select()
          .single();
        if (error) throw error;
        if (data) {
          onProfileUpdate(data);
          setIsEditing(false);
          toast.success('Profile saved');
          return;
        }
      }

      onProfileUpdate({ ...profile, ...updateData });
      setIsEditing(false);
      toast.success('Profile updated');
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error('Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  const addToArray = (arr: string[], value: string, setter: (arr: string[]) => void) => {
    if (!value.trim()) return;
    if (!arr.includes(value.trim())) {
      setter([...arr, value.trim()]);
    }
  };

  const removeFromArray = (arr: string[], value: string, setter: (arr: string[]) => void) => {
    setter(arr.filter(v => v !== value));
  };

  // Read-only view
  if (!isEditing) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-3">
          <CardTitle className="text-sm font-medium">Your Creator Profile</CardTitle>
          <Button variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
            <Edit2 className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {profileData.primary_niche && (
            <div>
              <span className="text-muted-foreground">Niche:</span>{' '}
              <span className="font-medium">{profileData.primary_niche}</span>
            </div>
          )}
          
          {profileData.platforms?.length > 0 && (
            <div>
              <span className="text-muted-foreground block mb-1">Platforms:</span>
              <div className="flex flex-wrap gap-1">
                {profileData.platforms.map((p) => (
                  <Badge key={p} variant="secondary" className="text-xs">{p}</Badge>
                ))}
              </div>
            </div>
          )}
          
          {(pricingProfile.rate_floor.short_form_video || pricingProfile.base_rates.short_form_video?.with_30_day_ads) && (
            <div>
              <span className="text-muted-foreground">Rate Range:</span>{' '}
              <span className="font-medium">
                ${pricingProfile.rate_floor.short_form_video || '?'} - ${pricingProfile.base_rates.short_form_video?.with_30_day_ads || '?'}
              </span>
            </div>
          )}
          
          {preferences.comfort_with_negotiation && (
            <div>
              <span className="text-muted-foreground">Negotiation comfort:</span>{' '}
              <Badge variant="outline" className="text-xs capitalize">{preferences.comfort_with_negotiation}</Badge>
            </div>
          )}
          
          {!profileData.primary_niche && !profileData.platforms?.length && (
            <p className="text-muted-foreground text-xs">
              Click edit to set up your profile. Millie uses this to give personalized advice.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  // Edit view with tabs
  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between py-3">
        <CardTitle className="text-sm font-medium">Edit Profile</CardTitle>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => setIsEditing(false)} disabled={isSaving}>
            <X className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleSave} disabled={isSaving}>
            <Save className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-2">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5 h-8">
            <TabsTrigger value="profile" className="text-xs px-1"><User className="h-3 w-3" /></TabsTrigger>
            <TabsTrigger value="pricing" className="text-xs px-1"><DollarSign className="h-3 w-3" /></TabsTrigger>
            <TabsTrigger value="preferences" className="text-xs px-1"><Settings className="h-3 w-3" /></TabsTrigger>
            <TabsTrigger value="rights" className="text-xs px-1"><Shield className="h-3 w-3" /></TabsTrigger>
            <TabsTrigger value="goals" className="text-xs px-1"><Target className="h-3 w-3" /></TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-3 mt-3">
            <div className="space-y-2">
              <Label className="text-xs">Primary Niche</Label>
              <Input
                value={profileData.primary_niche}
                onChange={(e) => setProfileData({ ...profileData, primary_niche: e.target.value })}
                placeholder="e.g., Beauty, Tech"
                className="h-8 text-sm"
              />
            </div>
            
            <div className="space-y-2">
              <Label className="text-xs">Platforms</Label>
              <div className="flex gap-1">
                <Input
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray(profileData.platforms, newPlatform, (arr) => setProfileData({ ...profileData, platforms: arr })), setNewPlatform(''))}
                  placeholder="TikTok, Instagram..."
                  className="h-8 text-sm"
                />
                <Button type="button" size="sm" onClick={() => { addToArray(profileData.platforms, newPlatform, (arr) => setProfileData({ ...profileData, platforms: arr })); setNewPlatform(''); }}>+</Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {profileData.platforms?.map((p) => (
                  <Badge key={p} variant="secondary" className="text-xs cursor-pointer" onClick={() => removeFromArray(profileData.platforms, p, (arr) => setProfileData({ ...profileData, platforms: arr }))}>
                    {p} ×
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Experience Level</Label>
              <Select value={profileData.experience_level} onValueChange={(v: 'beginner' | 'intermediate' | 'advanced') => setProfileData({ ...profileData, experience_level: v })}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Secondary Niches</Label>
              <div className="flex gap-1">
                <Input
                  value={newNiche}
                  onChange={(e) => setNewNiche(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray(profileData.secondary_niches, newNiche, (arr) => setProfileData({ ...profileData, secondary_niches: arr })), setNewNiche(''))}
                  placeholder="Add niche"
                  className="h-8 text-sm"
                />
                <Button type="button" size="sm" onClick={() => { addToArray(profileData.secondary_niches, newNiche, (arr) => setProfileData({ ...profileData, secondary_niches: arr })); setNewNiche(''); }}>+</Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {profileData.secondary_niches?.map((n) => (
                  <Badge key={n} variant="secondary" className="text-xs cursor-pointer" onClick={() => removeFromArray(profileData.secondary_niches, n, (arr) => setProfileData({ ...profileData, secondary_niches: arr }))}>
                    {n} ×
                  </Badge>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Pricing Tab */}
          <TabsContent value="pricing" className="space-y-3 mt-3">
            <div className="space-y-2">
              <Label className="text-xs">Video Rate Floor ($)</Label>
              <Input
                type="number"
                value={pricingProfile.rate_floor.short_form_video || ''}
                onChange={(e) => setPricingProfile({ 
                  ...pricingProfile, 
                  rate_floor: { ...pricingProfile.rate_floor, short_form_video: Number(e.target.value) || undefined }
                })}
                placeholder="Minimum video rate"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Video Rate (Organic) ($)</Label>
              <Input
                type="number"
                value={pricingProfile.base_rates.short_form_video?.organic_only || ''}
                onChange={(e) => setPricingProfile({ 
                  ...pricingProfile, 
                  base_rates: { 
                    ...pricingProfile.base_rates, 
                    short_form_video: { 
                      ...pricingProfile.base_rates.short_form_video,
                      organic_only: Number(e.target.value) || 0
                    }
                  }
                })}
                placeholder="Base video rate"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Video Rate (30-day ads) ($)</Label>
              <Input
                type="number"
                value={pricingProfile.base_rates.short_form_video?.with_30_day_ads || ''}
                onChange={(e) => setPricingProfile({ 
                  ...pricingProfile, 
                  base_rates: { 
                    ...pricingProfile.base_rates, 
                    short_form_video: { 
                      ...pricingProfile.base_rates.short_form_video,
                      organic_only: pricingProfile.base_rates.short_form_video?.organic_only || 0,
                      with_30_day_ads: Number(e.target.value) || undefined
                    }
                  }
                })}
                placeholder="Rate with 30-day ads"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Photo Rate Floor ($)</Label>
              <Input
                type="number"
                value={pricingProfile.rate_floor.photo || ''}
                onChange={(e) => setPricingProfile({ 
                  ...pricingProfile, 
                  rate_floor: { ...pricingProfile.rate_floor, photo: Number(e.target.value) || undefined }
                })}
                placeholder="Minimum photo rate"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Bundle Minimum ($)</Label>
              <Input
                type="number"
                value={pricingProfile.rate_floor.bundle_minimum || ''}
                onChange={(e) => setPricingProfile({ 
                  ...pricingProfile, 
                  rate_floor: { ...pricingProfile.rate_floor, bundle_minimum: Number(e.target.value) || undefined }
                })}
                placeholder="Minimum bundle price"
                className="h-8 text-sm"
              />
            </div>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-3 mt-3">
            <div className="space-y-2">
              <Label className="text-xs">Negotiation Comfort</Label>
              <Select value={preferences.comfort_with_negotiation} onValueChange={(v: 'low' | 'medium' | 'high') => setPreferences({ ...preferences, comfort_with_negotiation: v })}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low - Need lots of coaching</SelectItem>
                  <SelectItem value="medium">Medium - Some experience</SelectItem>
                  <SelectItem value="high">High - Comfortable negotiating</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Tone Toward Brands</Label>
              <Select value={preferences.tone_preference_toward_brands} onValueChange={(v: 'blunt' | 'confident_polite' | 'ultra_professional') => setPreferences({ ...preferences, tone_preference_toward_brands: v })}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blunt">Blunt & Direct</SelectItem>
                  <SelectItem value="confident_polite">Confident & Polite</SelectItem>
                  <SelectItem value="ultra_professional">Ultra Professional</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs">Accept Gifted Deals</Label>
              <Switch
                checked={preferences.accepts_gifted_collabs}
                onCheckedChange={(checked) => setPreferences({ ...preferences, accepts_gifted_collabs: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs">Will Do Whitelisting (paid)</Label>
              <Switch
                checked={preferences.will_do_whitelisting}
                onCheckedChange={(checked) => setPreferences({ ...preferences, will_do_whitelisting: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs">Want Boundary Reminders</Label>
              <Switch
                checked={preferences.wants_strong_boundaries_reminders}
                onCheckedChange={(checked) => setPreferences({ ...preferences, wants_strong_boundaries_reminders: checked })}
              />
            </div>
          </TabsContent>

          {/* Usage Rights Tab */}
          <TabsContent value="rights" className="space-y-3 mt-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Organic Included by Default</Label>
              <Switch
                checked={usageRights.organic_included_by_default}
                onCheckedChange={(checked) => setUsageRights({ ...usageRights, organic_included_by_default: checked })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs">Ad Usage Always Extra</Label>
              <Switch
                checked={usageRights.ad_usage_always_extra}
                onCheckedChange={(checked) => setUsageRights({ ...usageRights, ad_usage_always_extra: checked })}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Perpetual Usage Policy</Label>
              <Select value={usageRights.perpetual_usage_policy} onValueChange={(v: 'never' | 'only_with_heavy_buyout') => setUsageRights({ ...usageRights, perpetual_usage_policy: v })}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">Never give perpetual</SelectItem>
                  <SelectItem value="only_with_heavy_buyout">Only with heavy buyout</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Whitelisting Policy</Label>
              <Select value={usageRights.whitelisting_policy} onValueChange={(v: 'free' | 'paid_only') => setUsageRights({ ...usageRights, whitelisting_policy: v })}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="paid_only">Paid only</SelectItem>
                  <SelectItem value="free">Included free</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Rights Notes</Label>
              <Textarea
                value={usageRights.notes}
                onChange={(e) => setUsageRights({ ...usageRights, notes: e.target.value })}
                placeholder="Any special rules for rights..."
                className="text-sm min-h-[60px]"
              />
            </div>
          </TabsContent>

          {/* Goals Tab */}
          <TabsContent value="goals" className="space-y-3 mt-3">
            <div className="space-y-2">
              <Label className="text-xs">Monthly Income Target ($)</Label>
              <Input
                type="number"
                value={goals.income_target_monthly || ''}
                onChange={(e) => setGoals({ ...goals, income_target_monthly: Number(e.target.value) || null })}
                placeholder="e.g., 5000"
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Target Brand Types</Label>
              <div className="flex gap-1">
                <Input
                  value={newBrandType}
                  onChange={(e) => setNewBrandType(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray(goals.target_brand_types, newBrandType, (arr) => setGoals({ ...goals, target_brand_types: arr })), setNewBrandType(''))}
                  placeholder="Skincare, Tech..."
                  className="h-8 text-sm"
                />
                <Button type="button" size="sm" onClick={() => { addToArray(goals.target_brand_types, newBrandType, (arr) => setGoals({ ...goals, target_brand_types: arr })); setNewBrandType(''); }}>+</Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {goals.target_brand_types?.map((t) => (
                  <Badge key={t} variant="secondary" className="text-xs cursor-pointer" onClick={() => removeFromArray(goals.target_brand_types, t, (arr) => setGoals({ ...goals, target_brand_types: arr }))}>
                    {t} ×
                  </Badge>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
