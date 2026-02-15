import { useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Check, AlertTriangle, Shield, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface RedFlag {
  issue: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  explanation: string;
  recommended_action: string;
}

interface ContractAnalysis {
  summary?: {
    deliverables?: string;
    payment_terms?: string;
    usage_rights?: string;
    ad_rights?: string;
    ownership?: string;
    exclusivity?: string;
    revisions?: string;
    deadlines?: string;
    termination_terms?: string;
  };
  red_flags?: RedFlag[];
  clauses_interpreted?: {
    licensing_terms?: string;
    usage_duration?: string;
    geographic_scope?: string;
    whitelisting?: string;
    payment_amount_and_method?: string;
    invoicing_and_late_fees?: string;
    exclusivity_scope?: string;
    non_compete_scope?: string;
    confidentiality_requirements?: string;
    indemnification?: string;
    warranties_and_liability?: string;
  };
  risk_score?: number;
  negotiation_recommendations?: {
    must_change?: string[];
    should_change?: string[];
    nice_to_change?: string[];
    suggested_counter_language?: string[];
    suggested_rate_increase?: string;
  };
  final_verdict?: 'safe' | 'needs revision' | 'unsafe';
  explanation?: string;
}

interface MillieContractResultProps {
  analysis: ContractAnalysis;
}

export function MillieContractResult({ analysis }: MillieContractResultProps) {
  const [expandedSections, setExpandedSections] = useState<string[]>(['red_flags', 'verdict']);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Safe access with defaults
  const safeAnalysis = {
    summary: analysis?.summary ?? {},
    red_flags: analysis?.red_flags ?? [],
    clauses_interpreted: analysis?.clauses_interpreted ?? {},
    risk_score: analysis?.risk_score ?? 0,
    negotiation_recommendations: {
      must_change: analysis?.negotiation_recommendations?.must_change ?? [],
      should_change: analysis?.negotiation_recommendations?.should_change ?? [],
      nice_to_change: analysis?.negotiation_recommendations?.nice_to_change ?? [],
      suggested_counter_language: analysis?.negotiation_recommendations?.suggested_counter_language ?? [],
      suggested_rate_increase: analysis?.negotiation_recommendations?.suggested_rate_increase ?? '',
    },
    final_verdict: analysis?.final_verdict ?? 'needs revision',
    explanation: analysis?.explanation ?? 'Unable to determine verdict from the provided contract.',
  };

  // Check if we have valid analysis data
  if (!analysis || (Object.keys(safeAnalysis.summary).length === 0 && safeAnalysis.red_flags.length === 0 && !analysis.risk_score)) {
    return (
      <Card className="border-destructive/50 bg-destructive/5">
        <CardContent className="pt-6">
          <div className="text-center text-destructive">
            <AlertTriangle className="h-10 w-10 mx-auto mb-2" />
            <p className="font-medium">Unable to analyze contract</p>
            <p className="text-sm text-muted-foreground mt-1">
              The analysis could not be completed. Please try again or paste the contract text directly.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const toggleSection = (section: string) => {
    setExpandedSections(prev =>
      prev.includes(section) ? prev.filter(s => s !== section) : [...prev, section]
    );
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-500 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'medium': return 'bg-yellow-500 text-black';
      case 'low': return 'bg-gray-400 text-white';
      default: return 'bg-gray-400 text-white';
    }
  };

  const getVerdictConfig = (verdict: string) => {
    switch (verdict) {
      case 'safe':
        return { color: 'text-green-600', bg: 'bg-green-50 border-green-200', icon: Shield, label: 'SAFE' };
      case 'needs revision':
        return { color: 'text-yellow-600', bg: 'bg-yellow-50 border-yellow-200', icon: AlertTriangle, label: 'NEEDS REVISION' };
      case 'unsafe':
        return { color: 'text-red-600', bg: 'bg-red-50 border-red-200', icon: AlertTriangle, label: 'UNSAFE' };
      default:
        return { color: 'text-gray-600', bg: 'bg-gray-50 border-gray-200', icon: FileText, label: 'UNKNOWN' };
    }
  };

  const getRiskColor = (score: number) => {
    if (score <= 2) return 'text-green-600';
    if (score <= 5) return 'text-yellow-600';
    if (score <= 7) return 'text-orange-600';
    return 'text-red-600';
  };

  const getRiskBgColor = (score: number) => {
    if (score <= 2) return 'bg-green-500';
    if (score <= 5) return 'bg-yellow-500';
    if (score <= 7) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const verdictConfig = getVerdictConfig(safeAnalysis.final_verdict);
  const summaryEntries = Object.entries(safeAnalysis.summary);
  const clausesEntries = Object.entries(safeAnalysis.clauses_interpreted);

  return (
    <div className="space-y-4">
      {/* Risk Score & Verdict */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-sm text-muted-foreground mb-2">Risk Score</div>
              <div className={cn('text-5xl font-bold', getRiskColor(safeAnalysis.risk_score))}>
                {safeAnalysis.risk_score}
              </div>
              <div className="text-sm text-muted-foreground mt-1">out of 10</div>
              <div className="mt-4 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn('h-full transition-all', getRiskBgColor(safeAnalysis.risk_score))}
                  style={{ width: `${safeAnalysis.risk_score * 10}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={cn('border-2', verdictConfig.bg)}>
          <CardContent className="pt-6">
            <div className="text-center">
              <verdictConfig.icon className={cn('h-10 w-10 mx-auto mb-2', verdictConfig.color)} />
              <div className={cn('text-2xl font-bold', verdictConfig.color)}>
                {verdictConfig.label}
              </div>
              <p className="text-sm text-muted-foreground mt-2">{safeAnalysis.explanation}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Red Flags */}
      <Collapsible open={expandedSections.includes('red_flags')} onOpenChange={() => toggleSection('red_flags')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                  Red Flags ({safeAnalysis.red_flags.length})
                </span>
                {expandedSections.includes('red_flags') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {safeAnalysis.red_flags.length === 0 ? (
                <p className="text-muted-foreground">No red flags detected.</p>
              ) : (
                safeAnalysis.red_flags.map((flag, index) => (
                  <div key={index} className="border rounded-lg p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{flag.issue || 'Unknown issue'}</span>
                      <Badge className={getSeverityColor(flag.severity || 'low')}>
                        {(flag.severity || 'low').toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{flag.explanation || 'No explanation provided'}</p>
                    <div className="bg-muted/50 rounded p-2 text-sm">
                      <span className="font-medium">Action:</span> {flag.recommended_action || 'Review this clause carefully'}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Summary */}
      {summaryEntries.length > 0 && (
        <Collapsible open={expandedSections.includes('summary')} onOpenChange={() => toggleSection('summary')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>Contract Summary</span>
                  {expandedSections.includes('summary') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {summaryEntries.map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</dt>
                      <dd className="font-medium mt-1">{value || 'Not specified'}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Clauses Interpreted */}
      {clausesEntries.length > 0 && (
        <Collapsible open={expandedSections.includes('clauses')} onOpenChange={() => toggleSection('clauses')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>Clauses Interpreted</span>
                  {expandedSections.includes('clauses') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <dl className="space-y-3 text-sm">
                  {clausesEntries.map(([key, value]) => (
                    <div key={key} className="border-b border-border pb-3 last:border-0">
                      <dt className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</dt>
                      <dd className="mt-1">{value || 'Not found in contract'}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Negotiation Recommendations */}
      <Collapsible open={expandedSections.includes('negotiation')} onOpenChange={() => toggleSection('negotiation')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span>Negotiation Recommendations</span>
                {expandedSections.includes('negotiation') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {safeAnalysis.negotiation_recommendations.must_change.length > 0 && (
                <div>
                  <h4 className="font-medium text-red-600 mb-2">Must Change</h4>
                  <ul className="space-y-1 text-sm">
                    {safeAnalysis.negotiation_recommendations.must_change.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-red-500">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {safeAnalysis.negotiation_recommendations.should_change.length > 0 && (
                <div>
                  <h4 className="font-medium text-yellow-600 mb-2">Should Change</h4>
                  <ul className="space-y-1 text-sm">
                    {safeAnalysis.negotiation_recommendations.should_change.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-yellow-500">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {safeAnalysis.negotiation_recommendations.nice_to_change.length > 0 && (
                <div>
                  <h4 className="font-medium text-green-600 mb-2">Nice to Change</h4>
                  <ul className="space-y-1 text-sm">
                    {safeAnalysis.negotiation_recommendations.nice_to_change.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-green-500">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {safeAnalysis.negotiation_recommendations.suggested_counter_language.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Counter Scripts</h4>
                  <div className="space-y-2">
                    {safeAnalysis.negotiation_recommendations.suggested_counter_language.map((script, index) => (
                      <div key={index} className="bg-muted rounded-lg p-3 relative group">
                        <p className="text-sm pr-8">{script}</p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => copyToClipboard(script, index)}
                        >
                          {copiedIndex === index ? (
                            <Check className="h-3 w-3 text-green-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {safeAnalysis.negotiation_recommendations.suggested_rate_increase && (
                <div className="bg-primary/10 rounded-lg p-4">
                  <h4 className="font-medium text-primary mb-1">Suggested Rate Increase</h4>
                  <p className="text-sm">{safeAnalysis.negotiation_recommendations.suggested_rate_increase}</p>
                </div>
              )}

              {/* Show message if no recommendations */}
              {safeAnalysis.negotiation_recommendations.must_change.length === 0 &&
               safeAnalysis.negotiation_recommendations.should_change.length === 0 &&
               safeAnalysis.negotiation_recommendations.nice_to_change.length === 0 &&
               safeAnalysis.negotiation_recommendations.suggested_counter_language.length === 0 &&
               !safeAnalysis.negotiation_recommendations.suggested_rate_increase && (
                <p className="text-muted-foreground">No specific negotiation recommendations at this time.</p>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </div>
  );
}
