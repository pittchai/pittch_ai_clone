import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Video, FileText, Loader2, X, Film, Link, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { showAICreditError, showRateLimitError } from '@/hooks/useAICreditsError';
import { ContentAnalysisResult } from './ContentAnalysisResult';
import { useVideoCompression } from '@/hooks/useVideoCompression';
import { UPLOAD_LIMITS } from '@/constants/upload-limits';

// Reference for scrolling to results

export interface GradeBreakdown {
  hook: number;
  pacing: number;
  messaging: number;
  visuals: number;
  audio: number;
  cta: number;
  brand_alignment: number;
}

export interface ContentAnalysis {
  strengths: string[];
  weaknesses: string[];
  fix_immediately: string[];
  hook_options: string[];
  cta_options: string[];
  shot_list: {
    a_roll: string[];
    b_roll: string[];
  };
  script_enhancements: string[];
  structure_fixes: string[];
  brand_alignment_notes: string[];
  red_flags: string[];
  reshoot_recommendations: string[];
  content_grade: number;
  grade_breakdown?: GradeBreakdown;
}

interface ContentAnalyzerProps {
  creatorProfile?: any;
  userName?: string | null;
}

export function ContentAnalyzer({ creatorProfile, userName }: ContentAnalyzerProps) {
  const [contentText, setContentText] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [platform, setPlatform] = useState<string>('tiktok');
  const [contentType, setContentType] = useState<string>('video');
  const [industry, setIndustry] = useState<string>('beauty');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ContentAnalysis | null>(null);
  const [inputMode, setInputMode] = useState<'describe' | 'upload' | 'url'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const { compress, isCompressing, progress: compressionProgress } = useVideoCompression();
  const [largeVideoWarning, setLargeVideoWarning] = useState(false);

  const isValidVideoUrl = (url: string): boolean => {
    const patterns = [
      /^https?:\/\/(www\.)?youtube\.com\/watch\?v=/,
      /^https?:\/\/(www\.)?youtu\.be\//,
      /^https?:\/\/(www\.)?youtube\.com\/shorts\//,
      /^https?:\/\/(www\.)?instagram\.com\/(reel|p)\//,
      /^https?:\/\/.+\.(mp4|webm|mov|m4v)(\?.*)?$/i,
    ];
    return patterns.some(pattern => pattern.test(url));
  };

  const getVideoEmbedInfo = (url: string): { type: 'youtube' | 'instagram' | 'direct' | null; embedUrl: string | null; thumbnailUrl: string | null } => {
    // YouTube - use youtube-nocookie.com for privacy-enhanced mode (avoids blocking issues)
    const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
    if (youtubeMatch) {
      const videoId = youtubeMatch[1];
      return {
        type: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
        thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      };
    }

    // Instagram
    const instagramMatch = url.match(/instagram\.com\/(reel|p)\/([a-zA-Z0-9_-]+)/);
    if (instagramMatch) {
      return {
        type: 'instagram',
        embedUrl: `https://www.instagram.com/${instagramMatch[1]}/${instagramMatch[2]}/embed`,
        thumbnailUrl: null
      };
    }

    // Direct video file URLs
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)) {
      return {
        type: 'direct',
        embedUrl: url,
        thumbnailUrl: null
      };
    }

    return { type: null, embedUrl: null, thumbnailUrl: null };
  };

  const videoEmbedInfo = videoUrlInput ? getVideoEmbedInfo(videoUrlInput) : null;

  // Auto-detect platform from URL
  useEffect(() => {
    if (!videoUrlInput || inputMode !== 'url') return;
    
    if (videoUrlInput.includes('youtube.com') || videoUrlInput.includes('youtu.be')) {
      if (videoUrlInput.includes('/shorts/')) {
        setPlatform('youtube');
      } else {
        setPlatform('youtube');
      }
    } else if (videoUrlInput.includes('instagram.com')) {
    } else if (videoUrlInput.includes('instagram.com')) {
      setPlatform('instagram');
    }
  }, [videoUrlInput, inputMode]);

  const handleFileSelect = useCallback(async (file: File) => {
    const validTypes = UPLOAD_LIMITS.SUPPORTED_VIDEO_TYPES as readonly string[];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|mov|webm)$/i)) {
      toast.error('Please upload a valid video file (MP4, MOV, or WebM)');
      return;
    }
    
    const fileSizeMB = file.size / (1024 * 1024);
    
    // Check file size - 20MB upload limit
    if (fileSizeMB > UPLOAD_LIMITS.VIDEO_MAX_UPLOAD_MB) {
      toast.error(`Video is too large (${fileSizeMB.toFixed(1)}MB). Maximum size is ${UPLOAD_LIMITS.VIDEO_MAX_UPLOAD_MB}MB.`);
      return;
    }
    
    // Set initial file for preview
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    
    // Auto-compress if video is too large for AI vision
    if (fileSizeMB > UPLOAD_LIMITS.VIDEO_MAX_VISION_MB) {
      setLargeVideoWarning(true);
      toast.info(`Compressing video to ${UPLOAD_LIMITS.VIDEO_MAX_VISION_MB}MB for AI analysis...`);
      
      try {
        const result = await compress(file, UPLOAD_LIMITS.VIDEO_MAX_VISION_MB);
        
        if (result.compressionRatio > 1) {
          const compressedSizeMB = result.compressedSize / (1024 * 1024);
          
          // Replace with compressed file
          URL.revokeObjectURL(url);
          const newUrl = URL.createObjectURL(result.file);
          setSelectedFile(result.file);
          setPreviewUrl(newUrl);
          
          if (result.meetsTarget) {
            toast.success(`Compressed to ${compressedSizeMB.toFixed(1)}MB! Ready for AI analysis.`);
            setLargeVideoWarning(false);
          } else {
            toast.warning(`Compressed to ${compressedSizeMB.toFixed(1)}MB - add detailed notes for best results`, {
              duration: 5000,
            });
          }
        }
      } catch (error) {
        toast.error('Auto-compression failed. Add detailed notes for text-based analysis.');
      }
    } else {
      setLargeVideoWarning(false);
    }
  }, [compress]);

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

  const clearVideo = useCallback(() => {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setLargeVideoWarning(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [previewUrl]);

  const uploadVideo = async (): Promise<{ url: string; filePath: string } | null> => {
    if (!selectedFile) return null;
    
    setIsUploading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${session.user.id}/${Date.now()}-analysis.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('content-uploads')
        .upload(fileName, selectedFile);

      if (uploadError) throw uploadError;

      const { data: signedData } = await supabase.storage
        .from('content-uploads')
        .createSignedUrl(fileName, 3600);

      return { url: signedData?.signedUrl || '', filePath: fileName };
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload video');
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (inputMode === 'describe' && !contentText.trim()) {
      toast.error('Please enter content to analyze');
      return;
    }
    if (inputMode === 'upload' && !selectedFile) {
      toast.error('Please upload a video to analyze');
      return;
    }
    if (inputMode === 'url' && !videoUrlInput.trim()) {
      toast.error('Please enter a video URL');
      return;
    }
    if (inputMode === 'url' && !isValidVideoUrl(videoUrlInput.trim())) {
      toast.error('Please enter a valid YouTube, TikTok, or Instagram URL');
      return;
    }

    setIsAnalyzing(true);
    setAnalysis(null);

    let uploadedFilePath: string | null = null;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to analyze content');
        return;
      }

      let videoUrl: string | null = null;
      
      if (inputMode === 'upload' && selectedFile) {
        const uploadResult = await uploadVideo();
        if (!uploadResult) {
          setIsAnalyzing(false);
          return;
        }
        videoUrl = uploadResult.url;
        uploadedFilePath = uploadResult.filePath;
      } else if (inputMode === 'url') {
        videoUrl = videoUrlInput.trim();
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: 'content_analysis',
          contentText: inputMode === 'describe' ? contentText : (contentText || undefined),
          platform: platform,
          contentType: contentType,
          industry: industry,
          creatorProfile: creatorProfile,
          userName: userName,
          videoUrl: videoUrl,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to analyze content' }));
        if (response.status === 402) {
          showAICreditError();
        } else if (response.status === 429) {
          showRateLimitError();
        } else {
          toast.error(errorData.error || 'Failed to analyze content');
        }
        return;
      }

      const data = await response.json();
      
      // Validate that we got analysis data
      if (!data.analysis || typeof data.analysis !== 'object') {
        toast.error('Invalid analysis response received');
        return;
      }
      
      setAnalysis(data.analysis);
      
      // Auto-scroll to results after a brief delay for render
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'start'
        });
      });
    } catch (error) {
      console.error('Content analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze content');
    } finally {
      // Clean up uploaded file after analysis (success or failure)
      if (uploadedFilePath) {
        supabase.storage
          .from('content-uploads')
          .remove([uploadedFilePath])
          .catch((err) => console.error('Failed to delete uploaded file:', err));
      }
      setIsAnalyzing(false);
    }
  };

  // Allow analysis even with compression option showing (user can proceed with warning)
  // But require notes if video is too large for visual analysis
  const canAnalyze = inputMode === 'describe' 
    ? contentText.trim() 
    : inputMode === 'upload' 
      ? selectedFile !== null
      : videoUrlInput.trim() && isValidVideoUrl(videoUrlInput.trim());

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 px-1 sm:px-0">
      <div className="pl-10 sm:pl-0">
        <h2 className="text-lg sm:text-xl font-semibold mb-1 sm:mb-2">Content Analyzer</h2>
        <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">
          Upload a video, paste a URL, or describe your content for tactical feedback.
        </p>
      </div>

      <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as 'describe' | 'upload' | 'url')} className="w-full">
        <TabsList className="grid w-full grid-cols-3 h-auto p-1">
          <TabsTrigger value="upload" className="gap-1.5 text-xs sm:text-sm py-2 px-1.5 sm:px-3">
            <Film className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span className="hidden xs:inline">Upload</span>
            <span className="xs:hidden">Upload</span>
          </TabsTrigger>
          <TabsTrigger value="url" className="gap-1.5 text-xs sm:text-sm py-2 px-1.5 sm:px-3">
            <Link className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span className="hidden xs:inline">Paste URL</span>
            <span className="xs:hidden">URL</span>
          </TabsTrigger>
          <TabsTrigger value="describe" className="gap-1.5 text-xs sm:text-sm py-2 px-1.5 sm:px-3">
            <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            <span className="hidden xs:inline">Describe</span>
            <span className="xs:hidden">Text</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
        <Card className="shadow-sm">
          <CardContent className="p-3 sm:p-4">
            <label className="text-xs sm:text-sm font-medium mb-1 sm:mb-1.5 block">Industry</label>
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm">
                <SelectValue placeholder="Select industry" />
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
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-3 sm:p-4">
            <label className="text-xs sm:text-sm font-medium mb-1 sm:mb-1.5 block">Content Type</label>
            <Select value={contentType} onValueChange={setContentType}>
              <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm">
                <SelectValue placeholder="Select content type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="video">Video / Rough Edit</SelectItem>
                <SelectItem value="script">Script</SelectItem>
                <SelectItem value="caption">Caption</SelectItem>
                <SelectItem value="hook">Hook Only</SelectItem>
                <SelectItem value="raw_footage">Raw Footage Description</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-3 sm:p-4">
            <label className="text-xs sm:text-sm font-medium mb-1 sm:mb-1.5 block">Platform</label>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm">
                <SelectValue placeholder="Select platform" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tiktok">TikTok</SelectItem>
                <SelectItem value="instagram">Instagram Reels</SelectItem>
                <SelectItem value="youtube">YouTube Shorts</SelectItem>
                <SelectItem value="paid_ads">Paid Ads</SelectItem>
                <SelectItem value="organic">Organic Social</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </div>

      {inputMode === 'upload' && (
        <div className="space-y-3 sm:space-y-4">
          {!selectedFile ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-5 sm:p-8 text-center cursor-pointer transition-colors ${
                isDragging 
                  ? 'border-primary bg-primary/5' 
                  : 'border-border hover:border-primary/50 hover:bg-muted/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                className="hidden"
              />
              <Video className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 text-muted-foreground" />
              <p className="text-xs sm:text-sm font-medium mb-1">Drop your video here or click to upload</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">MP4, MOV, or WebM • Max 20MB</p>
            </div>
          ) : (
            <Card className="overflow-hidden">
              <div className="relative">
                <video
                  src={previewUrl || undefined}
                  controls
                  className="w-full max-h-[400px] object-contain bg-black"
                />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2"
                  onClick={clearVideo}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                {isCompressing && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Compressing video...</span>
                      <span className="font-medium">{Math.round(compressionProgress)}%</span>
                    </div>
                    <Progress value={compressionProgress} className="h-2" />
                  </div>
                )}
                {largeVideoWarning && !isCompressing && (
                  <Alert variant="destructive" className="bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-700 dark:text-amber-400">
                      Compression couldn't reduce this video below 4MB. Add detailed notes below for best results.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}
          
          <div className="space-y-1.5 sm:space-y-2">
            <label className="text-xs sm:text-sm font-medium">Additional Notes (Optional)</label>
            <Textarea
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder="Add context about your video: what's the hook? what product are you featuring?"
              className="min-h-[80px] sm:min-h-[100px] text-xs sm:text-sm"
            />
          </div>
        </div>
      )}

      {inputMode === 'url' && (
        <div className="space-y-3 sm:space-y-4">
          <div className="space-y-1.5 sm:space-y-2">
            <label className="text-xs sm:text-sm font-medium">Video URL</label>
            <Input
              value={videoUrlInput}
              onChange={(e) => setVideoUrlInput(e.target.value)}
              placeholder="Paste YouTube or Instagram URL..."
              className="text-xs sm:text-sm h-9 sm:h-10"
            />
            <p className="text-[10px] sm:text-xs text-muted-foreground">
              Supported: YouTube, Instagram Reels, direct video URLs
            </p>
            <p className="text-[10px] sm:text-xs text-amber-600 dark:text-amber-400 leading-relaxed">
              Note: For best results, upload video file or add detailed notes below.
            </p>
          </div>

          {/* Video Preview */}
          {videoEmbedInfo?.type && (
            <Card className="overflow-hidden">
              <div className="relative aspect-video bg-black flex items-center justify-center">
                {videoEmbedInfo.type === 'youtube' && videoEmbedInfo.embedUrl && (
                  <iframe
                    src={`${videoEmbedInfo.embedUrl}?rel=0&modestbranding=1`}
                    className="absolute inset-0 w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                    title="YouTube video preview"
                  />
                )}
                {videoEmbedInfo.type === 'instagram' && videoEmbedInfo.embedUrl && (
                  <div className="w-full h-full flex items-center justify-center overflow-hidden">
                    <iframe
                      src={videoEmbedInfo.embedUrl}
                      className="h-full w-full max-w-[400px]"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="Instagram video preview"
                    />
                  </div>
                )}
                {videoEmbedInfo.type === 'direct' && videoEmbedInfo.embedUrl && (
                  <video
                    src={videoEmbedInfo.embedUrl}
                    controls
                    className="w-full h-full object-contain"
                  />
                )}
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 z-10"
                  onClick={() => setVideoUrlInput('')}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <CardContent className="pt-3 pb-3">
                <p className="text-xs text-muted-foreground truncate flex items-center gap-2">
                  <Link className="h-3 w-3 flex-shrink-0" />
                  {videoUrlInput}
                </p>
              </CardContent>
            </Card>
          )}
          
          <div className="space-y-1.5 sm:space-y-2">
            <label className="text-xs sm:text-sm font-medium">Additional Notes (Optional)</label>
            <Textarea
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder="Add context about your video: what's the hook? what product are you featuring?"
              className="min-h-[80px] sm:min-h-[100px] text-xs sm:text-sm"
            />
          </div>
        </div>
      )}

      {inputMode === 'describe' && (
        <div className="space-y-1.5 sm:space-y-2">
          <label className="text-xs sm:text-sm font-medium">Your Content</label>
          <Textarea
            value={contentText}
            onChange={(e) => setContentText(e.target.value)}
            placeholder={contentType === 'script' 
              ? "Paste your script here...\n\nExample:\n[HOOK] \"You're doing skincare wrong...\"\n[PROBLEM] Most people apply products in the wrong order...\n[SOLUTION] Here's the right way..."
              : contentType === 'caption'
              ? "Paste your caption here..."
              : contentType === 'hook'
              ? "Enter your hook (first 1-3 seconds of content)..."
              : "Describe your video content, shot by shot, or paste your script..."}
            className="min-h-[180px] sm:min-h-[250px] font-mono text-xs sm:text-sm"
          />
        </div>
      )}

      <Button
        onClick={handleAnalyze}
        disabled={!canAnalyze || isAnalyzing || isUploading || isCompressing}
        className="w-full gap-2 min-h-[44px] text-sm sm:text-base"
        size="lg"
      >
        {isUploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="hidden sm:inline">Uploading Video...</span>
            <span className="sm:hidden">Uploading...</span>
          </>
        ) : isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Analyzing...
          </>
        ) : (
          <>
            Analyze Content
          </>
        )}
      </Button>

      {analysis && (
        <div ref={resultsRef}>
          <ContentAnalysisResult analysis={analysis} />
        </div>
      )}
    </div>
  );
}
