import { useState, useRef } from 'react';
import { Loader2, Handshake, ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { showAICreditError, showRateLimitError } from '@/hooks/useAICreditsError';
import { NegotiationResult } from './NegotiationResult';
import { NegotiationPresets } from './NegotiationPresets';
import { NegotiationScripts } from './NegotiationScripts';

interface NegotiationAnalysis {
  risk_level: 'low' | 'moderate' | 'high' | 'critical';
  hidden_brand_intent: string[];
  leverage_analysis: {
    creator_leverage: string[];
    brand_leverage: string[];
    who_has_power: 'creator' | 'brand' | 'balanced';
    summary: string;
  };
  recommended_rates: {
    minimum_viable: number;
    recommended_counter: number;
    premium_with_rights: number;
    usage_rights_fee: number;
    explanation: string;
  };
  scope_management: string[];
  exact_message_to_send: string;
  what_not_to_say: string[];
  walk_away_option: {
    should_walk: boolean;
    script: string;
  };
  tone_advice: string[];
  timeline_recommendation: 'wait' | 'counter' | 'clarify' | 'accept' | 'walk_away';
  next_action: string;
}

interface DealContext {
  num_videos: number;
  num_photos: number;
  usage_rights: string;
  ad_usage_duration_days: number;
  brand_size: string;
  industry: string;
  will_post_on_social: boolean;
}

interface NegotiationCoachProps {
  creatorProfile?: {
    niche?: string;
    rate_floor?: number;
    rate_ceiling?: number;
    specialties?: string[];
    follower_count?: number;
  } | null;
  userName?: string | null;
}

export function NegotiationCoach({ creatorProfile, userName }: NegotiationCoachProps) {
  const [brandMessage, setBrandMessage] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<NegotiationAnalysis | null>(null);
  const [scriptsOpen, setScriptsOpen] = useState(false);
  const [dealContextOpen, setDealContextOpen] = useState(false);
  const [isHighlighted, setIsHighlighted] = useState(false);
  const brandMessageRef = useRef<HTMLDivElement>(null);
  
  const [dealContext, setDealContext] = useState<DealContext>({
    num_videos: 0,
    num_photos: 0,
    usage_rights: 'organic_only',
    ad_usage_duration_days: 0,
    brand_size: 'mid_size',
    industry: 'lifestyle',
    will_post_on_social: false,
  });

  const handlePresetSelect = (template: string) => {
    setBrandMessage(template);
    
    // Trigger highlight animation
    setIsHighlighted(true);
    setTimeout(() => setIsHighlighted(false), 1500);
    
    // Auto-scroll to the brand message section on mobile
    setTimeout(() => {
      brandMessageRef.current?.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start' 
      });
    }, 100);
  };

  const updateDealContext = (field: keyof DealContext, value: string | number | boolean) => {
    setDealContext(prev => ({ ...prev, [field]: value }));
  };

  const analyzeNegotiation = async () => {
    if (!brandMessage.trim()) {
      toast.error('Please enter the brand message to analyze');
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to use the Negotiation Coach');
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: 'negotiation_coach',
          brandMessage: brandMessage,
          creatorProfile: creatorProfile,
          userName: userName,
          dealContext: dealContextOpen ? dealContext : null,
        }),
      });

      if (!response.ok) {
        if (response.status === 402) {
          showAICreditError();
          return;
        }
        if (response.status === 429) {
          showRateLimitError();
          return;
        }
        const error = await response.json();
        throw new Error(error.error || 'Failed to analyze negotiation');
      }

      const data = await response.json();
      setAnalysis(data.analysis);
    } catch (error) {
      console.error('Negotiation analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze negotiation');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
          <Handshake className="h-5 w-5" />
          Negotiation Coach
        </h2>
        <p className="text-muted-foreground text-sm">
          Paste the brand's message below. Millie will analyze their intent, identify leverage, and give you the exact counter-message to send.
        </p>
      </div>

      {/* Preset Templates */}
      <NegotiationPresets onSelect={handlePresetSelect} />

      {/* Brand Message Input */}
      <Card ref={brandMessageRef}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Brand Message</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={brandMessage}
            onChange={(e) => setBrandMessage(e.target.value)}
            placeholder="Paste the brand's email, DM, or offer here..."
            className={`min-h-[180px] font-mono text-sm transition-all duration-500 ${
              isHighlighted 
                ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' 
                : ''
            }`}
          />

          {/* Deal Context (Optional) */}
          <Collapsible open={dealContextOpen} onOpenChange={setDealContextOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between text-muted-foreground h-auto py-2">
                <span className="flex items-center gap-2 text-left text-wrap">
                  <Settings2 className="h-4 w-4 shrink-0" />
                  <span className="text-xs sm:text-sm">Add Deal Details (for better rate calculations)</span>
                </span>
                {dealContextOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="num_videos">Number of Videos</Label>
                  <Input
                    id="num_videos"
                    type="number"
                    min={0}
                    value={dealContext.num_videos}
                    onChange={(e) => updateDealContext('num_videos', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="num_photos">Number of Photos</Label>
                  <Input
                    id="num_photos"
                    type="number"
                    min={0}
                    value={dealContext.num_photos}
                    onChange={(e) => updateDealContext('num_photos', parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="usage_rights">Usage Rights</Label>
                  <Select
                    value={dealContext.usage_rights}
                    onValueChange={(v) => updateDealContext('usage_rights', v)}
                  >
                    <SelectTrigger id="usage_rights">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="organic_only">Organic Only</SelectItem>
                      <SelectItem value="paid_ads">Paid Ads</SelectItem>
                      <SelectItem value="whitelisting">Whitelisting</SelectItem>
                      <SelectItem value="perpetual">Perpetual/Buyout</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ad_duration">Ad Duration (days)</Label>
                  <Select
                    value={String(dealContext.ad_usage_duration_days)}
                    onValueChange={(v) => updateDealContext('ad_usage_duration_days', parseInt(v))}
                  >
                    <SelectTrigger id="ad_duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">No Ads</SelectItem>
                      <SelectItem value="30">30 Days</SelectItem>
                      <SelectItem value="60">60 Days</SelectItem>
                      <SelectItem value="90">90 Days</SelectItem>
                      <SelectItem value="365">1 Year</SelectItem>
                      <SelectItem value="999">Perpetual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="brand_size">Brand Size</Label>
                  <Select
                    value={dealContext.brand_size}
                    onValueChange={(v) => updateDealContext('brand_size', v)}
                  >
                    <SelectTrigger id="brand_size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="startup">Startup</SelectItem>
                      <SelectItem value="small">Small Business</SelectItem>
                      <SelectItem value="mid_size">Mid-Size</SelectItem>
                      <SelectItem value="enterprise">Enterprise</SelectItem>
                      <SelectItem value="global">Global Brand</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Select
                    value={dealContext.industry}
                    onValueChange={(v) => updateDealContext('industry', v)}
                  >
                    <SelectTrigger id="industry">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beauty">Beauty & Cosmetics</SelectItem>
                      <SelectItem value="fashion">Fashion & Apparel</SelectItem>
                      <SelectItem value="food">Food & Beverage</SelectItem>
                      <SelectItem value="health">Health & Wellness</SelectItem>
                      <SelectItem value="home">Home & Lifestyle</SelectItem>
                      <SelectItem value="tech">Tech & Gaming</SelectItem>
                      <SelectItem value="travel">Travel & Hospitality</SelectItem>
                      <SelectItem value="finance">Finance & Business</SelectItem>
                      <SelectItem value="entertainment">Entertainment</SelectItem>
                      <SelectItem value="education">Education</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="will_post">Post on Your Social?</Label>
                  <p className="text-xs text-muted-foreground">Adds 30-50% premium</p>
                </div>
                <Switch
                  id="will_post"
                  checked={dealContext.will_post_on_social}
                  onCheckedChange={(v) => updateDealContext('will_post_on_social', v)}
                />
              </div>
            </CollapsibleContent>
          </Collapsible>
          
          <Button
            onClick={analyzeNegotiation}
            disabled={!brandMessage.trim() || isAnalyzing}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              'Analyze & Get Counter Script'
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Analysis Results */}
      {analysis && <NegotiationResult analysis={analysis} />}

      {/* Quick Reply Scripts */}
      <Collapsible open={scriptsOpen} onOpenChange={setScriptsOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" className="w-full justify-between">
            <span>50+ Quick Reply Scripts</span>
            {scriptsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-4">
          <NegotiationScripts />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
