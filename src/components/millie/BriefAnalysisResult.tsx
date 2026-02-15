import { useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Check, Lightbulb, Target, Video, Camera, AlertTriangle, Ban, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import type { BriefAnalysis } from './ContentStrategy';

interface BriefAnalysisResultProps {
  analysis: BriefAnalysis;
}

export function BriefAnalysisResult({ analysis }: BriefAnalysisResultProps) {
  const [expandedSections, setExpandedSections] = useState<string[]>(['concepts', 'hook_options']);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  const toggleSection = (section: string) => {
    setExpandedSections(prev =>
      prev.includes(section) ? prev.filter(s => s !== section) : [...prev, section]
    );
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Brief Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Brief Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted rounded-lg p-4">
            <p className="text-sm">{analysis.plain_english_summary}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Target Audience:</span>
              <p className="font-medium mt-1">{analysis.target_audience}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Platform Requirements:</span>
              <p className="font-medium mt-1">{analysis.platform_requirements}</p>
            </div>
            <div className="md:col-span-2">
              <span className="text-muted-foreground">Tone & Style:</span>
              <p className="font-medium mt-1">{analysis.tone_and_style}</p>
            </div>
          </div>

          {analysis.required_messaging && analysis.required_messaging.length > 0 && (
            <div>
              <span className="text-muted-foreground text-sm">Required Messaging:</span>
              <div className="flex flex-wrap gap-2 mt-2">
                {analysis.required_messaging.map((msg, i) => (
                  <Badge key={i} variant="secondary">{msg}</Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Content Concepts */}
      <Collapsible open={expandedSections.includes('concepts')} onOpenChange={() => toggleSection('concepts')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-yellow-500" />
                  Content Concepts ({analysis.content_concepts?.length || 0})
                </span>
                {expandedSections.includes('concepts') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {analysis.content_concepts?.map((concept, index) => (
                <div key={index} className="border rounded-lg p-4 space-y-3">
                  <h4 className="font-semibold">{concept.title}</h4>
                  <p className="text-sm text-muted-foreground">{concept.description}</p>
                  <div className="bg-muted rounded-lg p-3">
                    <span className="text-xs font-medium text-muted-foreground block mb-1">Script Outline:</span>
                    <p className="text-sm">{concept.script_outline}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Hook Options */}
      <Collapsible open={expandedSections.includes('hook_options')} onOpenChange={() => toggleSection('hook_options')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Video className="h-5 w-5 text-primary" />
                  Hook Options ({analysis.hook_options?.length || 0})
                </span>
                {expandedSections.includes('hook_options') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-2">
              {analysis.hook_options?.map((hook, index) => (
                <div key={index} className="bg-muted rounded-lg p-3 relative group">
                  <p className="text-sm pr-8 font-medium">"{hook}"</p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => copyToClipboard(hook, `hook-${index}`)}
                  >
                    {copiedIndex === `hook-${index}` ? (
                      <Check className="h-3 w-3 text-green-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* CTA Options */}
      <Collapsible open={expandedSections.includes('cta_options')} onOpenChange={() => toggleSection('cta_options')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-primary" />
                  CTA Options ({analysis.cta_options?.length || 0})
                </span>
                {expandedSections.includes('cta_options') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-2">
              {analysis.cta_options?.map((cta, index) => (
                <div key={index} className="bg-muted rounded-lg p-3 relative group">
                  <p className="text-sm pr-8">"{cta}"</p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => copyToClipboard(cta, `cta-${index}`)}
                  >
                    {copiedIndex === `cta-${index}` ? (
                      <Check className="h-3 w-3 text-green-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </div>
              ))}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Shot List */}
      <Collapsible open={expandedSections.includes('shot_list')} onOpenChange={() => toggleSection('shot_list')}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Camera className="h-5 w-5 text-primary" />
                  Full Shot List
                </span>
                {expandedSections.includes('shot_list') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-medium mb-2 text-sm">A-Roll (Main Footage)</h4>
                <ul className="space-y-1">
                  {analysis.shot_list?.a_roll?.map((shot, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-primary">•</span>
                      {shot}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-2 text-sm">B-Roll (Supplementary)</h4>
                <ul className="space-y-1">
                  {analysis.shot_list?.b_roll?.map((shot, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-muted-foreground">•</span>
                      {shot}
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Compliance Risks */}
      {analysis.compliance_risks && analysis.compliance_risks.length > 0 && (
        <Collapsible open={expandedSections.includes('compliance')} onOpenChange={() => toggleSection('compliance')}>
          <Card className="border-yellow-200 bg-yellow-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-yellow-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    Compliance Risks ({analysis.compliance_risks.length})
                  </span>
                  {expandedSections.includes('compliance') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {analysis.compliance_risks.map((risk, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-yellow-600">⚠</span>
                      {risk}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* What to Avoid */}
      {analysis.what_to_avoid && analysis.what_to_avoid.length > 0 && (
        <Collapsible open={expandedSections.includes('avoid')} onOpenChange={() => toggleSection('avoid')}>
          <Card className="border-red-200 bg-red-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-red-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Ban className="h-5 w-5 text-red-600" />
                    What to Avoid ({analysis.what_to_avoid.length})
                  </span>
                  {expandedSections.includes('avoid') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {analysis.what_to_avoid.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-red-600">✗</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}
    </div>
  );
}