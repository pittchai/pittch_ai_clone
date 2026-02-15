import { useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Check, AlertTriangle, ThumbsUp, Video, MessageSquare, Camera, Scissors, Target, Award } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { ContentAnalysis } from './ContentAnalyzer';

interface ContentAnalysisResultProps {
  analysis: ContentAnalysis;
}

function getGradeInfo(score: number): { letter: string; color: string; bgColor: string; borderColor: string } {
  if (score >= 90) return { letter: 'A+', color: 'text-green-700', bgColor: 'bg-green-100', borderColor: 'border-green-300' };
  if (score >= 85) return { letter: 'A', color: 'text-green-600', bgColor: 'bg-green-50', borderColor: 'border-green-200' };
  if (score >= 80) return { letter: 'A-', color: 'text-cyan-600', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' };
  if (score >= 75) return { letter: 'B+', color: 'text-cyan-600', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' };
  if (score >= 70) return { letter: 'B', color: 'text-cyan-600', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' };
  if (score >= 65) return { letter: 'B-', color: 'text-yellow-600', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200' };
  if (score >= 60) return { letter: 'C+', color: 'text-yellow-600', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200' };
  if (score >= 55) return { letter: 'C', color: 'text-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200' };
  if (score >= 50) return { letter: 'C-', color: 'text-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200' };
  if (score >= 40) return { letter: 'D', color: 'text-red-500', bgColor: 'bg-red-50', borderColor: 'border-red-200' };
  return { letter: 'F', color: 'text-red-600', bgColor: 'bg-red-100', borderColor: 'border-red-300' };
}

function getProgressColor(score: number): string {
  if (score >= 85) return 'bg-green-500';
  if (score >= 70) return 'bg-cyan-500';
  if (score >= 50) return 'bg-yellow-500';
  return 'bg-red-500';
}

function getScoreLabel(score: number): string {
  if (score >= 85) return "Brand-ready + conversion-optimized!";
  if (score >= 70) return "Solid content. Minor adjustments recommended.";
  if (score >= 50) return "Needs improvement. Apply the priority fixes first.";
  return "Needs major changes. Review all sections carefully.";
}

interface GradeBarProps {
  label: string;
  score: number;
  max: number;
}

function GradeBar({ label, score, max }: GradeBarProps) {
  const percentage = (score / max) * 100;
  const getBarColor = () => {
    const ratio = score / max;
    if (ratio >= 0.8) return 'bg-green-500';
    if (ratio >= 0.6) return 'bg-cyan-500';
    if (ratio >= 0.4) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-medium w-28 text-muted-foreground">{label}</span>
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div 
          className={cn("h-full rounded-full transition-all", getBarColor())}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-xs font-bold w-12 text-right">{score}/{max}</span>
    </div>
  );
}

export function ContentAnalysisResult({ analysis }: ContentAnalysisResultProps) {
  const [expandedSections, setExpandedSections] = useState<string[]>(['fix_immediately', 'hook_options', 'grade_breakdown']);
  const [copiedIndex, setCopiedIndex] = useState<string | null>(null);

  // Safely access properties with defaults to prevent crashes
  const safeAnalysis = {
    content_grade: analysis?.content_grade ?? 0,
    grade_breakdown: analysis?.grade_breakdown,
    strengths: analysis?.strengths ?? [],
    weaknesses: analysis?.weaknesses ?? [],
    fix_immediately: analysis?.fix_immediately ?? [],
    hook_options: analysis?.hook_options ?? [],
    cta_options: analysis?.cta_options ?? [],
    shot_list: {
      a_roll: analysis?.shot_list?.a_roll ?? [],
      b_roll: analysis?.shot_list?.b_roll ?? [],
    },
    script_enhancements: analysis?.script_enhancements ?? [],
    structure_fixes: analysis?.structure_fixes ?? [],
    brand_alignment_notes: analysis?.brand_alignment_notes ?? [],
    red_flags: analysis?.red_flags ?? [],
    reshoot_recommendations: analysis?.reshoot_recommendations ?? [],
  };

  const gradeInfo = getGradeInfo(safeAnalysis.content_grade);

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

  // If analysis is completely empty/invalid, show an error message
  if (!analysis || typeof analysis !== 'object') {
    return (
      <Card className="border-destructive bg-destructive/10">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <p className="font-medium">Unable to display analysis results. Please try again.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Content Grade */}
      {safeAnalysis.content_grade !== undefined && (
        <Card className={cn("border-2", gradeInfo.borderColor, gradeInfo.bgColor)}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-6">
              <div className={cn(
                "flex-shrink-0 w-20 h-20 rounded-xl flex items-center justify-center border-2",
                gradeInfo.borderColor, gradeInfo.bgColor
              )}>
                <span className={cn("text-3xl font-bold", gradeInfo.color)}>
                  {gradeInfo.letter}
                </span>
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award className={cn("h-5 w-5", gradeInfo.color)} />
                    <span className="font-semibold">Content Grade</span>
                  </div>
                  <span className={cn("text-2xl font-bold", gradeInfo.color)}>
                    {safeAnalysis.content_grade}/100
                  </span>
                </div>
                <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                  <div 
                    className={cn("absolute inset-y-0 left-0 rounded-full transition-all", getProgressColor(safeAnalysis.content_grade))}
                    style={{ width: `${safeAnalysis.content_grade}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {getScoreLabel(safeAnalysis.content_grade)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Grade Breakdown */}
      {safeAnalysis.grade_breakdown && (
        <Collapsible open={expandedSections.includes('grade_breakdown')} onOpenChange={() => toggleSection('grade_breakdown')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-primary" />
                    Score Breakdown
                  </span>
                  {expandedSections.includes('grade_breakdown') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-3">
                <GradeBar label="Hook" score={safeAnalysis.grade_breakdown.hook ?? 0} max={20} />
                <GradeBar label="Pacing" score={safeAnalysis.grade_breakdown.pacing ?? 0} max={20} />
                <GradeBar label="Messaging" score={safeAnalysis.grade_breakdown.messaging ?? 0} max={20} />
                <GradeBar label="Visuals" score={safeAnalysis.grade_breakdown.visuals ?? 0} max={15} />
                <GradeBar label="Audio" score={safeAnalysis.grade_breakdown.audio ?? 0} max={10} />
                <GradeBar label="CTA" score={safeAnalysis.grade_breakdown.cta ?? 0} max={10} />
                <GradeBar label="Brand Fit" score={safeAnalysis.grade_breakdown.brand_alignment ?? 0} max={5} />
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Strengths */}
      {safeAnalysis.strengths.length > 0 && (
        <Collapsible open={expandedSections.includes('strengths')} onOpenChange={() => toggleSection('strengths')}>
          <Card className="border-green-200 bg-green-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-green-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base text-green-700">
                  <span className="flex items-center gap-2">
                    <ThumbsUp className="h-5 w-5" />
                    Strengths ({safeAnalysis.strengths.length})
                  </span>
                  {expandedSections.includes('strengths') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.strengths.map((item, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <span className="text-green-600 mt-0.5">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Weaknesses */}
      {safeAnalysis.weaknesses.length > 0 && (
        <Collapsible open={expandedSections.includes('weaknesses')} onOpenChange={() => toggleSection('weaknesses')}>
          <Card className="border-yellow-200 bg-yellow-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-yellow-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base text-yellow-700">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    Weaknesses ({safeAnalysis.weaknesses.length})
                  </span>
                  {expandedSections.includes('weaknesses') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.weaknesses.map((item, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <span className="text-yellow-600 mt-0.5">!</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Fix This Immediately */}
      {safeAnalysis.fix_immediately.length > 0 && (
        <Collapsible open={expandedSections.includes('fix_immediately')} onOpenChange={() => toggleSection('fix_immediately')}>
          <Card className="border-red-200 bg-red-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-red-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base text-red-700">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    Fix This Immediately ({safeAnalysis.fix_immediately.length})
                  </span>
                  {expandedSections.includes('fix_immediately') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ol className="space-y-3">
                  {safeAnalysis.fix_immediately.map((item, index) => (
                    <li key={index} className="flex items-start gap-3 text-sm">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-xs font-bold">
                        {index + 1}
                      </span>
                      <span className="font-medium">{item}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Hook Options */}
      {safeAnalysis.hook_options.length > 0 && (
        <Collapsible open={expandedSections.includes('hook_options')} onOpenChange={() => toggleSection('hook_options')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Video className="h-5 w-5 text-primary" />
                    Hook Options ({safeAnalysis.hook_options.length})
                  </span>
                  {expandedSections.includes('hook_options') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-2">
                {safeAnalysis.hook_options.map((hook, index) => (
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
      )}

      {/* CTA Options */}
      {safeAnalysis.cta_options.length > 0 && (
        <Collapsible open={expandedSections.includes('cta_options')} onOpenChange={() => toggleSection('cta_options')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-primary" />
                    CTA Options ({safeAnalysis.cta_options.length})
                  </span>
                  {expandedSections.includes('cta_options') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-2">
                {safeAnalysis.cta_options.map((cta, index) => (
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
      )}

      {/* Shot List */}
      {(safeAnalysis.shot_list.a_roll.length > 0 || safeAnalysis.shot_list.b_roll.length > 0) && (
        <Collapsible open={expandedSections.includes('shot_list')} onOpenChange={() => toggleSection('shot_list')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Camera className="h-5 w-5 text-primary" />
                    Shot List Recommendations
                  </span>
                  {expandedSections.includes('shot_list') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="space-y-4">
                {safeAnalysis.shot_list.a_roll.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2 text-sm">A-Roll (Main Footage)</h4>
                    <ul className="space-y-1">
                      {safeAnalysis.shot_list.a_roll.map((shot, index) => (
                        <li key={index} className="text-sm flex items-start gap-2">
                          <span className="text-primary">•</span>
                          {shot}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {safeAnalysis.shot_list.b_roll.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2 text-sm">B-Roll (Supplementary)</h4>
                    <ul className="space-y-1">
                      {safeAnalysis.shot_list.b_roll.map((shot, index) => (
                        <li key={index} className="text-sm flex items-start gap-2">
                          <span className="text-muted-foreground">•</span>
                          {shot}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Script Enhancements */}
      {safeAnalysis.script_enhancements.length > 0 && (
        <Collapsible open={expandedSections.includes('script_enhancements')} onOpenChange={() => toggleSection('script_enhancements')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    Script Enhancements
                  </span>
                  {expandedSections.includes('script_enhancements') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.script_enhancements.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-primary font-bold">{index + 1}.</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Structure Fixes */}
      {safeAnalysis.structure_fixes.length > 0 && (
        <Collapsible open={expandedSections.includes('structure_fixes')} onOpenChange={() => toggleSection('structure_fixes')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Scissors className="h-5 w-5 text-primary" />
                    Structure Fixes
                  </span>
                  {expandedSections.includes('structure_fixes') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.structure_fixes.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-primary">→</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Red Flags */}
      {safeAnalysis.red_flags.length > 0 && (
        <Collapsible open={expandedSections.includes('red_flags')} onOpenChange={() => toggleSection('red_flags')}>
          <Card className="border-red-200">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2 text-red-600">
                    <AlertTriangle className="h-5 w-5" />
                    Red Flags ({safeAnalysis.red_flags.length})
                  </span>
                  {expandedSections.includes('red_flags') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.red_flags.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-red-600">⚠</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Reshoot Recommendations */}
      {safeAnalysis.reshoot_recommendations.length > 0 && (
        <Collapsible open={expandedSections.includes('reshoot_recommendations')} onOpenChange={() => toggleSection('reshoot_recommendations')}>
          <Card className="border-orange-200 bg-orange-50/50">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-orange-100/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base text-orange-700">
                  <span className="flex items-center gap-2">
                    <Video className="h-5 w-5" />
                    Reshoot Recommendations ({safeAnalysis.reshoot_recommendations.length})
                  </span>
                  {expandedSections.includes('reshoot_recommendations') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.reshoot_recommendations.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-orange-600">📹</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Brand Alignment Notes */}
      {safeAnalysis.brand_alignment_notes.length > 0 && (
        <Collapsible open={expandedSections.includes('brand_alignment_notes')} onOpenChange={() => toggleSection('brand_alignment_notes')}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-primary" />
                    Brand Alignment Notes ({safeAnalysis.brand_alignment_notes.length})
                  </span>
                  {expandedSections.includes('brand_alignment_notes') ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </CardTitle>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <ul className="space-y-2">
                  {safeAnalysis.brand_alignment_notes.map((item, index) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="text-primary">•</span>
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