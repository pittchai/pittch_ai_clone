import { useState, useRef, useCallback } from 'react';
import { Loader2, Target, FileText, Upload, X, File } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BriefAnalysisResult } from './BriefAnalysisResult';
import { showAICreditError, showRateLimitError } from '@/hooks/useAICreditsError';

export interface BriefAnalysis {
  plain_english_summary: string;
  target_audience: string;
  required_messaging: string[];
  platform_requirements: string;
  tone_and_style: string;
  content_concepts: Array<{
    title: string;
    description: string;
    script_outline: string;
  }>;
  hook_options: string[];
  cta_options: string[];
  shot_list: {
    a_roll: string[];
    b_roll: string[];
  };
  compliance_risks: string[];
  what_to_avoid: string[];
}

interface ContentStrategyProps {
  creatorProfile?: any;
  userName?: string | null;
}

export function ContentStrategy({ creatorProfile, userName }: ContentStrategyProps) {
  const [briefText, setBriefText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<BriefAnalysis | null>(null);
  const [inputMode, setInputMode] = useState<'paste' | 'upload'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedText, setParsedText] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(async (file: File) => {
    const isPdf = file.type.includes('pdf') || file.name.toLowerCase().endsWith('.pdf');
    const isDocx = file.type.includes('wordprocessingml') || 
                   file.type.includes('msword') || 
                   file.name.toLowerCase().endsWith('.docx') ||
                   file.name.toLowerCase().endsWith('.doc');
    
    if (!isPdf && !isDocx) {
      toast.error('Please upload a PDF or Word document (.docx)');
      return;
    }
    
    if (file.size > 20 * 1024 * 1024) {
      toast.error('File must be under 20MB');
      return;
    }

    setSelectedFile(file);
    setParsedText(null);
    
    // Parse PDF using edge function
    setIsParsing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to upload files');
        return;
      }

      // Convert file to base64
      const arrayBuffer = await file.arrayBuffer();
      const base64 = btoa(
        new Uint8Array(arrayBuffer).reduce(
          (data, byte) => data + String.fromCharCode(byte),
          ''
        )
      );

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/parse-document`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          fileBase64: base64,
          fileName: file.name,
          fileType: file.type,
        }),
      });

      if (!response.ok) {
        if (response.status === 402) {
          showAICreditError();
          setSelectedFile(null);
          setIsParsing(false);
          return;
        }
        if (response.status === 429) {
          showRateLimitError();
          setSelectedFile(null);
          setIsParsing(false);
          return;
        }
        const error = await response.json();
        throw new Error(error.error || 'Failed to parse PDF');
      }

      const data = await response.json();
      setParsedText(data.text);
      toast.success('Document parsed successfully');
    } catch (error) {
      console.error('Document parse error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to parse document');
      setSelectedFile(null);
    } finally {
      setIsParsing(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const clearFile = useCallback(() => {
    setSelectedFile(null);
    setParsedText(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleAnalyze = async () => {
    const textToAnalyze = inputMode === 'paste' ? briefText : parsedText;
    
    if (!textToAnalyze?.trim()) {
      toast.error(inputMode === 'paste' 
        ? 'Please enter a brand brief to analyze' 
        : 'Please upload and parse a PDF first');
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to analyze briefs');
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: 'brief_analysis',
          briefText: textToAnalyze,
          creatorProfile: creatorProfile,
          userName: userName,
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
        throw new Error(error.error || 'Failed to analyze brief');
      }

      const data = await response.json();
      setAnalysis(data.analysis);
    } catch (error) {
      console.error('Brief analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze brief');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const canAnalyze = inputMode === 'paste' ? briefText.trim() : parsedText;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-2">Content Strategy</h2>
        <p className="text-muted-foreground text-sm">
          Upload a PDF or paste your brand brief. Millie will extract requirements, generate content concepts, 
          scripts, hook variations, shot lists, and strategy recommendations.
        </p>
      </div>

      <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as 'paste' | 'upload')} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="upload" className="gap-2">
            <Upload className="h-4 w-4" />
            Upload PDF
          </TabsTrigger>
          <TabsTrigger value="paste" className="gap-2">
            <FileText className="h-4 w-4" />
            Paste Brief
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {inputMode === 'upload' && (
        <div className="space-y-4">
          {!selectedFile ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragging 
                  ? 'border-primary bg-primary/5' 
                  : 'border-border hover:border-primary/50 hover:bg-muted/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                className="hidden"
              />
              <File className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-sm font-medium mb-1">Drop your brief here or click to upload</p>
              <p className="text-xs text-muted-foreground">PDF or Word documents • Max 20MB</p>
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center ${
                    selectedFile.name.toLowerCase().endsWith('.pdf') 
                      ? 'bg-red-100' 
                      : 'bg-blue-100'
                  }`}>
                    <File className={`h-6 w-6 ${
                      selectedFile.name.toLowerCase().endsWith('.pdf') 
                        ? 'text-red-600' 
                        : 'text-blue-600'
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                    {isParsing && (
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Extracting text from document...
                      </div>
                    )}
                    {parsedText && !isParsing && (
                      <p className="text-xs text-green-600 mt-2">
                        ✓ Extracted {parsedText.length.toLocaleString()} characters
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={clearFile}
                    disabled={isParsing}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                
                {parsedText && (
                  <div className="mt-4">
                    <label className="text-xs font-medium text-muted-foreground mb-2 block">
                      Extracted Content Preview
                    </label>
                    <div className="bg-muted rounded-lg p-3 max-h-[200px] overflow-auto">
                      <p className="text-xs font-mono whitespace-pre-wrap">
                        {parsedText.slice(0, 2000)}
                        {parsedText.length > 2000 && '...'}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {inputMode === 'paste' && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Brand Brief</label>
          <Textarea
            value={briefText}
            onChange={(e) => setBriefText(e.target.value)}
            placeholder="Paste the brand brief here...

Example:
Campaign: Summer Skincare Launch
Product: Hydrating Face Mist
Target: Women 25-45
Platforms: TikTok, Instagram Reels
Key Message: Stay refreshed all summer
Required: Show product application, mention key ingredients
Don't: Make medical claims, show competitors
Deliverables: 2 videos, 15-30 seconds each
..."
            className="min-h-[300px] font-mono text-sm"
          />
        </div>
      )}

      <Button
        onClick={handleAnalyze}
        disabled={!canAnalyze || isAnalyzing || isParsing}
        className="w-full gap-2"
        size="lg"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Generating Strategy...
          </>
        ) : (
          <>
            <Target className="h-4 w-4" />
            Generate Content Strategy
          </>
        )}
      </Button>

      {analysis && <BriefAnalysisResult analysis={analysis} />}
    </div>
  );
}
