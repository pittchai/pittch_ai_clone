import { useState, useRef, useMemo } from 'react';
import { Loader2, Wrench, AlertTriangle, Check, X, ArrowRight, Upload, FileText, Image, Video, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { MilliePdfUploader } from './MilliePdfUploader';
import { showAICreditError, showRateLimitError } from '@/hooks/useAICreditsError';

export interface MatchAnalysis {
  what_matches: string[];
  what_is_missing: string[];
  required_changes: string[];
  shots_to_add: string[];
  missing_words_phrases: string[];
  tone_mismatches: string[];
  compliance_risks: string[];
  rejection_reasons: string[];
  exact_fixes: Array<{
    type: 'add' | 'replace' | 'remove' | 'reshoot';
    instruction: string;
  }>;
  content_grade: number;
  next_steps: string[];
  summary: string;
}

interface ContentToBriefMatcherProps {
  creatorProfile?: any;
  userName?: string | null;
}

export function ContentToBriefMatcher({ creatorProfile, userName }: ContentToBriefMatcherProps) {
  const [briefText, setBriefText] = useState('');
  const [contentDescription, setContentDescription] = useState('');
  const [briefInputMode, setBriefInputMode] = useState<'upload' | 'paste'>('upload');
  const [contentInputMode, setContentInputMode] = useState<'upload' | 'describe'>('upload');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<MatchAnalysis | null>(null);
  const [isPdfParsing, setIsPdfParsing] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Create preview URL for uploaded file
  const previewUrl = useMemo(() => {
    if (!uploadedFile) return null;
    return URL.createObjectURL(uploadedFile);
  }, [uploadedFile]);

  const handleBriefExtracted = (text: string) => {
    setBriefText(text);
    toast.success('Brief extracted successfully');
  };

  const handleContentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];
    if (!validTypes.includes(file.type)) {
      toast.error('Please upload an image (JPG, PNG, WebP) or video (MP4, MOV, WebM)');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast.error('File size must be under 50MB');
      return;
    }

    setUploadedFile(file);
  };

  const handleAnalyze = async () => {
    if (!briefText.trim()) {
      toast.error('Please provide the brand brief');
      return;
    }
    if (!contentDescription.trim() && !uploadedFile) {
      toast.error('Please upload content or describe it');
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to analyze');
        return;
      }

      // Build content text from description and file info
      let contentText = contentDescription;
      if (uploadedFile) {
        const fileType = uploadedFile.type.startsWith('video/') ? 'Video' : 'Image';
        contentText = `[${fileType} uploaded: ${uploadedFile.name}]\n\n${contentDescription}`;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: 'content_to_brief',
          contentText,
          briefText,
          creatorProfile,
          userName,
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
        throw new Error(error.error || 'Failed to analyze');
      }

      const data = await response.json();
      // Ensure all array fields have defaults to prevent rendering errors
      const safeAnalysis: MatchAnalysis = {
        what_matches: data.analysis?.what_matches || [],
        what_is_missing: data.analysis?.what_is_missing || [],
        required_changes: data.analysis?.required_changes || [],
        shots_to_add: data.analysis?.shots_to_add || [],
        missing_words_phrases: data.analysis?.missing_words_phrases || [],
        tone_mismatches: data.analysis?.tone_mismatches || [],
        compliance_risks: data.analysis?.compliance_risks || [],
        rejection_reasons: data.analysis?.rejection_reasons || [],
        exact_fixes: data.analysis?.exact_fixes || [],
        content_grade: data.analysis?.content_grade || 0,
        next_steps: data.analysis?.next_steps || [],
        summary: data.analysis?.summary || '',
      };
      setAnalysis(safeAnalysis);
    } catch (error) {
      console.error('Match analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getGradeColor = (grade: number) => {
    if (grade >= 85) return 'text-green-600 bg-green-100 border-green-300';
    if (grade >= 70) return 'text-blue-600 bg-blue-100 border-blue-300';
    if (grade >= 50) return 'text-yellow-600 bg-yellow-100 border-yellow-300';
    return 'text-red-600 bg-red-100 border-red-300';
  };

  const getGradeLabel = (grade: number) => {
    if (grade >= 85) return 'Brand Ready';
    if (grade >= 70) return 'Solid';
    if (grade >= 50) return 'Needs Work';
    return 'Major Revisions Needed';
  };

  const getFixIcon = (type: string) => {
    switch (type) {
      case 'add': return <span className="text-green-600 font-bold">+</span>;
      case 'replace': return <ArrowRight className="h-3 w-3 text-blue-600" />;
      case 'remove': return <X className="h-3 w-3 text-red-600" />;
      case 'reshoot': return <span className="text-orange-600">🎬</span>;
      default: return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-2">Content-to-Brief Matching</h2>
        <p className="text-muted-foreground text-sm">
          Upload your brand brief and content. Millie will compare them and tell you exactly what needs to change.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Brief Input */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Brand Brief
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Tabs value={briefInputMode} onValueChange={(v) => setBriefInputMode(v as 'upload' | 'paste')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="upload">Upload PDF</TabsTrigger>
                <TabsTrigger value="paste">Paste Brief</TabsTrigger>
              </TabsList>
              <TabsContent value="upload" className="mt-3">
                <MilliePdfUploader onTextExtracted={handleBriefExtracted} isLoading={isPdfParsing} />
                {briefText && briefInputMode === 'upload' && (
                  <div className="mt-3 p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground mb-1">Extracted brief preview:</p>
                    <p className="text-sm line-clamp-3">{briefText}</p>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="paste" className="mt-3">
                <Textarea
                  value={briefText}
                  onChange={(e) => setBriefText(e.target.value)}
                  placeholder="Paste the brand brief requirements here..."
                  className="min-h-[180px] font-mono text-sm"
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Content Input */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Video className="h-4 w-4" />
              Your Content
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Tabs value={contentInputMode} onValueChange={(v) => setContentInputMode(v as 'upload' | 'describe')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="upload">Upload Media</TabsTrigger>
                <TabsTrigger value="describe">Describe Content</TabsTrigger>
              </TabsList>
              <TabsContent value="upload" className="mt-3 space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                  onChange={handleContentFileSelect}
                  className="hidden"
                />
                {uploadedFile && previewUrl ? (
                  <div className="space-y-3">
                    <div className="relative rounded-lg overflow-hidden bg-muted aspect-video flex items-center justify-center">
                      {uploadedFile.type.startsWith('video/') ? (
                        <video
                          src={previewUrl}
                          controls
                          className="max-h-[200px] w-auto rounded-lg"
                        />
                      ) : (
                        <img
                          src={previewUrl}
                          alt="Content preview"
                          className="max-h-[200px] w-auto object-contain rounded-lg"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground truncate flex-1">{uploadedFile.name}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Change
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors border-muted-foreground/25 hover:border-primary/50"
                  >
                    <div className="space-y-2">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload video or image
                      </p>
                      <p className="text-xs text-muted-foreground">
                        MP4, MOV, WebM, JPG, PNG (max 50MB)
                      </p>
                    </div>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="describe" className="mt-3">
                <Textarea
                  value={contentDescription}
                  onChange={(e) => setContentDescription(e.target.value)}
                  placeholder="Describe your content in detail: Script, shots, hook, CTA, visual elements, timing..."
                  className="min-h-[180px] text-sm"
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <Button
        onClick={handleAnalyze}
        disabled={!briefText.trim() || (!contentDescription.trim() && !uploadedFile) || isAnalyzing}
        className="w-full gap-2"
        size="lg"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Comparing...
          </>
        ) : (
          <>
            Compare Content to Brief
          </>
        )}
      </Button>

      {analysis && (
        <div className="space-y-4">
          {/* Content Grade */}
          <Card className={cn("border-2", getGradeColor(analysis.content_grade))}>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-5xl font-bold mb-2">{analysis.content_grade}</div>
                <p className="text-lg font-medium">{getGradeLabel(analysis.content_grade)}</p>
                <p className="text-sm mt-2 opacity-80">{analysis.summary}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* What Matches */}
            {analysis.what_matches.length > 0 && (
              <Card className="border-green-200 bg-green-50/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base text-green-700 flex items-center gap-2">
                    <Check className="h-5 w-5" />
                    What Matches ({analysis.what_matches.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {analysis.what_matches.map((item, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-green-600 mt-0.5">✓</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* What is Missing */}
            {analysis.what_is_missing.length > 0 && (
              <Card className="border-red-200 bg-red-50/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base text-red-700 flex items-center gap-2">
                    <X className="h-5 w-5" />
                    What is Missing ({analysis.what_is_missing.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1">
                    {analysis.what_is_missing.map((item, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="text-red-600 mt-0.5">✗</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Required Changes */}
          {analysis.required_changes.length > 0 && (
            <Card className="border-blue-200 bg-blue-50/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-blue-700 flex items-center gap-2">
                  <ArrowRight className="h-5 w-5" />
                  Required Changes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2">
                  {analysis.required_changes.map((item, i) => (
                    <li key={i} className="text-sm flex items-start gap-3">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}

          {/* Shots to Add & Missing Words */}
          {(analysis.shots_to_add.length > 0 || analysis.missing_words_phrases.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analysis.shots_to_add.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      📷 Shots to Add
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {analysis.shots_to_add.map((item, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <span className="text-primary">+</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {analysis.missing_words_phrases.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      📝 Missing Words/Phrases
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {analysis.missing_words_phrases.map((item, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <span className="text-primary">"</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Tone Mismatches & Compliance Risks */}
          {(analysis.tone_mismatches.length > 0 || analysis.compliance_risks.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analysis.tone_mismatches.length > 0 && (
                <Card className="border-yellow-200 bg-yellow-50/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-yellow-700">⚠️ Tone Mismatches</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {analysis.tone_mismatches.map((item, i) => (
                        <li key={i} className="text-sm">{item}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {analysis.compliance_risks.length > 0 && (
                <Card className="border-red-200 bg-red-50/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-red-700">🚨 Compliance Risks</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1">
                      {analysis.compliance_risks.map((item, i) => (
                        <li key={i} className="text-sm">{item}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Why Brand Might Reject */}
          {analysis.rejection_reasons.length > 0 && (
            <Card className="border-orange-200 bg-orange-50/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-orange-700 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Why Brand Might Reject
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1">
                  {analysis.rejection_reasons.map((item, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-orange-600">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Exact Fixes */}
          {analysis.exact_fixes.length > 0 && (
            <Card className="border-2 border-primary/50 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-primary" />
                  Exact Fixes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2">
                  {analysis.exact_fixes.map((fix, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm bg-background rounded-lg p-3 border">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          {getFixIcon(fix.type)}
                          <Badge variant="outline" className="text-xs capitalize">{fix.type}</Badge>
                        </div>
                        <p>{fix.instruction}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}

          {/* What to Do Next */}
          {analysis.next_steps.length > 0 && (
            <Card className="border-2 border-green-300 bg-green-50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-green-700 flex items-center gap-2">
                  <ChevronRight className="h-5 w-5" />
                  What to Do Next
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2">
                  {analysis.next_steps.map((step, i) => (
                    <li key={i} className="text-sm flex items-start gap-3">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-green-600 text-white flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}