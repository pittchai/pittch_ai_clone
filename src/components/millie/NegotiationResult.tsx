import { useState } from 'react';
import { Copy, Check, AlertTriangle, Shield, Target, DollarSign, MessageSquare, Ban, LogOut, Lightbulb, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface NegotiationAnalysis {
  risk_level?: 'low' | 'moderate' | 'high' | 'critical';
  hidden_brand_intent?: string[];
  leverage_analysis?: {
    creator_leverage?: string[];
    brand_leverage?: string[];
    who_has_power?: 'creator' | 'brand' | 'balanced';
    summary?: string;
  };
  recommended_rates?: {
    minimum_viable?: number;
    recommended_counter?: number;
    premium_with_rights?: number;
    usage_rights_fee?: number;
    explanation?: string;
  };
  scope_management?: string[];
  exact_message_to_send?: string;
  what_not_to_say?: string[];
  walk_away_option?: {
    should_walk?: boolean;
    script?: string;
  };
  tone_advice?: string[];
  timeline_recommendation?: 'wait' | 'counter' | 'clarify' | 'accept' | 'walk_away';
  next_action?: string;
}

interface NegotiationResultProps {
  analysis: NegotiationAnalysis;
}

export function NegotiationResult({ analysis }: NegotiationResultProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Safe access with defaults
  const safeAnalysis = {
    risk_level: analysis?.risk_level ?? 'moderate',
    hidden_brand_intent: analysis?.hidden_brand_intent ?? [],
    leverage_analysis: {
      creator_leverage: analysis?.leverage_analysis?.creator_leverage ?? [],
      brand_leverage: analysis?.leverage_analysis?.brand_leverage ?? [],
      who_has_power: analysis?.leverage_analysis?.who_has_power ?? 'balanced',
      summary: analysis?.leverage_analysis?.summary ?? 'Unable to determine leverage balance.',
    },
    recommended_rates: {
      minimum_viable: analysis?.recommended_rates?.minimum_viable ?? 0,
      recommended_counter: analysis?.recommended_rates?.recommended_counter ?? 0,
      premium_with_rights: analysis?.recommended_rates?.premium_with_rights ?? 0,
      usage_rights_fee: analysis?.recommended_rates?.usage_rights_fee ?? 0,
      explanation: analysis?.recommended_rates?.explanation ?? '',
    },
    scope_management: analysis?.scope_management ?? [],
    exact_message_to_send: analysis?.exact_message_to_send ?? '',
    what_not_to_say: analysis?.what_not_to_say ?? [],
    walk_away_option: {
      should_walk: analysis?.walk_away_option?.should_walk ?? false,
      script: analysis?.walk_away_option?.script ?? '',
    },
    tone_advice: analysis?.tone_advice ?? [],
    timeline_recommendation: analysis?.timeline_recommendation ?? 'counter',
    next_action: analysis?.next_action ?? 'Review the analysis and prepare your response.',
  };

  // Check if we have valid analysis data
  if (!analysis || (!safeAnalysis.exact_message_to_send && safeAnalysis.hidden_brand_intent.length === 0)) {
    return (
      <Card className="border-destructive/50 bg-destructive/5">
        <CardContent className="pt-6">
          <div className="text-center text-destructive">
            <AlertTriangle className="h-10 w-10 mx-auto mb-2" />
            <p className="font-medium">Unable to analyze negotiation</p>
            <p className="text-sm text-muted-foreground mt-1">
              The analysis could not be completed. Please try again with more details about the brand message.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const copyToClipboard = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low': return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'moderate': return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
      case 'high': return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
      case 'critical': return 'bg-red-500/10 text-red-600 border-red-500/20';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getTimelineColor = (rec: string) => {
    switch (rec) {
      case 'counter': return 'bg-primary/10 text-primary';
      case 'wait': return 'bg-blue-500/10 text-blue-600';
      case 'clarify': return 'bg-yellow-500/10 text-yellow-600';
      case 'accept': return 'bg-green-500/10 text-green-600';
      case 'walk_away': return 'bg-red-500/10 text-red-600';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getPowerColor = (power: string) => {
    switch (power) {
      case 'creator': return 'text-green-600';
      case 'brand': return 'text-red-600';
      case 'balanced': return 'text-yellow-600';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <div className="space-y-4">
      {/* Risk Level & Timeline */}
      <div className="flex flex-wrap gap-3">
        <Badge variant="outline" className={cn('text-sm px-3 py-1', getRiskColor(safeAnalysis.risk_level))}>
          <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />
          {safeAnalysis.risk_level.toUpperCase()} RISK
        </Badge>
        <Badge variant="outline" className={cn('text-sm px-3 py-1', getTimelineColor(safeAnalysis.timeline_recommendation))}>
          <Clock className="h-3.5 w-3.5 mr-1.5" />
          {safeAnalysis.timeline_recommendation.replace('_', ' ').toUpperCase()}
        </Badge>
        <Badge variant="outline" className={cn('text-sm px-3 py-1', getPowerColor(safeAnalysis.leverage_analysis.who_has_power))}>
          <Target className="h-3.5 w-3.5 mr-1.5" />
          Power: {safeAnalysis.leverage_analysis.who_has_power.toUpperCase()}
        </Badge>
      </div>

      {/* Next Action */}
      {safeAnalysis.next_action && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="pt-4">
            <p className="font-medium text-primary">{safeAnalysis.next_action}</p>
          </CardContent>
        </Card>
      )}

      {/* Hidden Brand Intent */}
      {safeAnalysis.hidden_brand_intent.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Hidden Brand Intent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {safeAnalysis.hidden_brand_intent.map((intent, i) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <span className="text-muted-foreground">•</span>
                  {intent}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Leverage Analysis */}
      {(safeAnalysis.leverage_analysis.creator_leverage.length > 0 || safeAnalysis.leverage_analysis.brand_leverage.length > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Target className="h-4 w-4" />
              Leverage Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {safeAnalysis.leverage_analysis.summary && (
              <p className="text-sm text-muted-foreground">{safeAnalysis.leverage_analysis.summary}</p>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {safeAnalysis.leverage_analysis.creator_leverage.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-green-600 mb-2">Your Leverage</h4>
                  <ul className="space-y-1">
                    {safeAnalysis.leverage_analysis.creator_leverage.map((item, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-green-600">+</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {safeAnalysis.leverage_analysis.brand_leverage.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-red-600 mb-2">Brand Leverage</h4>
                  <ul className="space-y-1">
                    {safeAnalysis.leverage_analysis.brand_leverage.map((item, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-red-600">-</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommended Rates */}
      {(safeAnalysis.recommended_rates.minimum_viable > 0 || safeAnalysis.recommended_rates.recommended_counter > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Recommended Rates
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground mb-1">Minimum</p>
                <p className="text-lg font-bold">${safeAnalysis.recommended_rates.minimum_viable.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                <p className="text-xs text-primary mb-1">Counter With</p>
                <p className="text-lg font-bold text-primary">${safeAnalysis.recommended_rates.recommended_counter.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground mb-1">Premium + Rights</p>
                <p className="text-lg font-bold">${safeAnalysis.recommended_rates.premium_with_rights.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground mb-1">Usage Rights Fee</p>
                <p className="text-lg font-bold">${safeAnalysis.recommended_rates.usage_rights_fee.toLocaleString()}</p>
              </div>
            </div>
            {safeAnalysis.recommended_rates.explanation && (
              <p className="text-sm text-muted-foreground">{safeAnalysis.recommended_rates.explanation}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Exact Message to Send */}
      {safeAnalysis.exact_message_to_send && (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-green-700">
              <MessageSquare className="h-4 w-4" />
              Exact Message to Send
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <pre className="whitespace-pre-wrap text-sm font-sans bg-background/50 p-4 rounded-lg border">
                {safeAnalysis.exact_message_to_send}
              </pre>
              <Button
                size="sm"
                variant="outline"
                className="absolute top-2 right-2"
                onClick={() => copyToClipboard(safeAnalysis.exact_message_to_send, 'message')}
              >
                {copiedField === 'message' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* What NOT to Say */}
      {safeAnalysis.what_not_to_say.length > 0 && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-700">
              <Ban className="h-4 w-4" />
              What NOT to Say
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {safeAnalysis.what_not_to_say.map((item, i) => (
                <li key={i} className="text-sm flex items-start gap-2 text-red-700">
                  <span>✗</span>
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Scope Management */}
      {safeAnalysis.scope_management.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Scope Management</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {safeAnalysis.scope_management.map((item, i) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <span className="text-muted-foreground">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Tone Advice */}
      {safeAnalysis.tone_advice.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="h-4 w-4" />
              Tone Advice
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {safeAnalysis.tone_advice.map((item, i) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <span className="text-primary">→</span>
                  {item}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Walk Away Option */}
      {safeAnalysis.walk_away_option.script && (
        <Card className={cn(
          safeAnalysis.walk_away_option.should_walk 
            ? 'border-red-500/30 bg-red-500/5' 
            : 'border-muted'
        )}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <LogOut className="h-4 w-4" />
              Walk-Away Option
              {safeAnalysis.walk_away_option.should_walk && (
                <Badge variant="destructive" className="ml-2">Recommended</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <pre className="whitespace-pre-wrap text-sm font-sans bg-background/50 p-4 rounded-lg border">
                {safeAnalysis.walk_away_option.script}
              </pre>
              <Button
                size="sm"
                variant="outline"
                className="absolute top-2 right-2"
                onClick={() => copyToClipboard(safeAnalysis.walk_away_option.script, 'walkaway')}
              >
                {copiedField === 'walkaway' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
