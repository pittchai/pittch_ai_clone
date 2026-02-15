import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { X, Video, GripVertical, Loader2, Upload, FileVideo } from "lucide-react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import type { PortfolioData, PortfolioVideo } from "@/pages/PortfolioEdit";

interface ContentTabProps {
  portfolio: PortfolioData;
  videos: PortfolioVideo[];
  setVideos: React.Dispatch<React.SetStateAction<PortfolioVideo[]>>;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const ALLOWED_TYPES = ["video/mp4", "video/quicktime", "video/webm"];

// Generate thumbnail from video file
const generateThumbnail = (file: File): Promise<Blob | null> => {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const objectUrl = URL.createObjectURL(file);

    // Timeout after 15 seconds
    const timeout = setTimeout(() => {
      cleanup();
      console.warn("Thumbnail generation timed out");
      resolve(null);
    }, 15000);

    const cleanup = () => {
      clearTimeout(timeout);
      URL.revokeObjectURL(objectUrl);
      video.remove();
    };

    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    // Don't set crossOrigin for local blob URLs

    video.onloadeddata = () => {
      // Wait for actual video data, not just metadata
      const seekTime = Math.min(1, video.duration * 0.25);
      video.currentTime = seekTime;
    };

    video.onseeked = () => {
      // Small delay to ensure frame is rendered
      requestAnimationFrame(() => {
        try {
          canvas.width = video.videoWidth || 720;
          canvas.height = video.videoHeight || 1280;
          
          if (canvas.width === 0 || canvas.height === 0) {
            canvas.width = 720;
            canvas.height = 1280;
          }
          
          ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          canvas.toBlob(
            (blob) => {
              cleanup();
              if (blob && blob.size > 0) {
                resolve(blob);
              } else {
                console.warn("Generated thumbnail blob is empty");
                resolve(null);
              }
            },
            "image/jpeg",
            0.85
          );
        } catch (error) {
          console.error("Error generating thumbnail:", error);
          cleanup();
          resolve(null);
        }
      });
    };

    video.onerror = (e) => {
      console.error("Video load error for thumbnail:", e);
      cleanup();
      resolve(null);
    };

    video.src = objectUrl;
    video.load();
  });
};

export const ContentTab = ({ portfolio, videos, setVideos }: ContentTabProps) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Unsupported format. Use MP4, MOV, or WebM.";
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File too large. Max size is 20MB (yours: ${(file.size / 1024 / 1024).toFixed(1)}MB)`;
    }
    return null;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const error = validateFile(file);
    if (error) {
      toast.error(error);
      return;
    }

    setSelectedFile(file);
  };

  const uploadVideo = async () => {
    if (!selectedFile) {
      toast.error("Please select a video file");
      return;
    }

    setUploading(true);
    setUploadProgress(10);

    try {
      // Get user ID for folder path
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error("Not authenticated");
      }

      const userId = session.user.id;
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      setUploadProgress(20);

      // Generate thumbnail
      const thumbnailBlob = await generateThumbnail(selectedFile);
      let thumbnailUrl: string | null = null;

      if (thumbnailBlob) {
        setUploadProgress(35);
        const thumbnailFileName = `${Date.now()}_${Math.random().toString(36).substring(7)}_thumb.jpg`;
        const thumbnailPath = `${userId}/${thumbnailFileName}`;

        const { error: thumbError } = await supabase.storage
          .from("portfolio-videos")
          .upload(thumbnailPath, thumbnailBlob, {
            cacheControl: "3600",
            upsert: false,
            contentType: "image/jpeg",
          });

        if (!thumbError) {
          const { data: { publicUrl: thumbUrl } } = supabase.storage
            .from("portfolio-videos")
            .getPublicUrl(thumbnailPath);
          thumbnailUrl = thumbUrl;
        }
      }

      setUploadProgress(50);

      // Upload video to storage
      const { error: uploadError } = await supabase.storage
        .from("portfolio-videos")
        .upload(filePath, selectedFile, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      setUploadProgress(80);

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("portfolio-videos")
        .getPublicUrl(filePath);

      setUploadProgress(90);

      // Save to database
      const { data, error: dbError } = await supabase
        .from("portfolio_videos")
        .insert({
          portfolio_id: portfolio.id,
          video_url: publicUrl,
          video_file_url: publicUrl,
          thumbnail_url: thumbnailUrl,
          is_uploaded: true,
          title: uploadTitle || null,
          views_display: null,
          sort_order: videos.length,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      setUploadProgress(100);
      setVideos([...videos, data as PortfolioVideo]);
      setSelectedFile(null);
      setUploadTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Video uploaded!");
    } catch (error: any) {
      console.error("Error uploading video:", error);
      toast.error(error.message || "Failed to upload video");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const removeVideo = async (videoId: string) => {
    const video = videos.find(v => v.id === videoId);
    
    try {
      // If it's an uploaded video, delete from storage first
      if (video?.video_file_url) {
        const url = new URL(video.video_file_url);
        const pathParts = url.pathname.split('/');
        const bucketIndex = pathParts.indexOf('portfolio-videos');
        if (bucketIndex !== -1) {
          const filePath = pathParts.slice(bucketIndex + 1).join('/');
          await supabase.storage.from("portfolio-videos").remove([filePath]);
        }
      }

      const { error } = await supabase
        .from("portfolio_videos")
        .delete()
        .eq("id", videoId);

      if (error) throw error;

      setVideos(videos.filter(v => v.id !== videoId));
      toast.success("Video removed");
    } catch (error: any) {
      toast.error("Failed to remove video");
    }
  };

  const isVideoUploaded = (video: PortfolioVideo) => {
    return !!video.is_uploaded || !!video.video_file_url;
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">My Portfolio</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Showcase your best work by uploading your best video content.
        </p>

        {/* Video grid */}
        {videos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
            {videos.map((video) => (
              <div
                key={video.id}
                className="relative group aspect-[9/16] bg-secondary rounded-lg overflow-hidden"
              >
                {isVideoUploaded(video) ? (
                  <video
                    src={video.video_file_url || video.video_url}
                    className="w-full h-full object-cover"
                    muted
                    playsInline
                    onMouseEnter={(e) => e.currentTarget.play()}
                    onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }}
                  />
                ) : video.thumbnail_url ? (
                  <img
                    src={video.thumbnail_url}
                    alt={video.title || "Video thumbnail"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Video className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                
                {/* Overlay with info */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                  <div className="flex justify-between">
                    <button className="text-white/70 hover:text-white cursor-grab">
                      <GripVertical className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => removeVideo(video.id)}
                      className="text-white/70 hover:text-red-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="text-white text-xs">
                    {isVideoUploaded(video) && (
                      <span className="inline-block bg-white/20 px-2 py-0.5 rounded text-[10px] mb-1">Uploaded</span>
                    )}
                    {video.title && <p className="font-medium truncate">{video.title}</p>}
                    {video.views_display && <p className="opacity-70">{video.views_display} views</p>}
                  </div>
                </div>

                {/* Play icon for non-uploaded videos */}
                {!isVideoUploaded(video) && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                      <div className="w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-foreground border-b-[6px] border-b-transparent ml-1" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Upload video section */}
        <div className="border rounded-lg p-4 space-y-4">
          {/* File drop zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors hover:border-primary hover:bg-muted/50"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              onChange={handleFileSelect}
              className="hidden"
            />
            {selectedFile ? (
              <div className="flex flex-col items-center gap-2">
                <FileVideo className="h-10 w-10 text-primary" />
                <p className="font-medium">{selectedFile.name}</p>
                <p className="text-sm text-muted-foreground">
                  {(selectedFile.size / 1024 / 1024).toFixed(1)} MB
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  Remove
                </Button>
              </div>
            ) : (
              <>
                <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                <p className="font-medium">Click to upload or drag & drop</p>
                <p className="text-sm text-muted-foreground">
                  MP4, MOV, WebM • Max 20MB
                </p>
              </>
            )}
          </div>

          {/* Upload progress */}
          {uploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Uploading...</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} />
            </div>
          )}

          {/* Title input */}
          <div className="space-y-2">
            <Label htmlFor="uploadTitle">Title (optional)</Label>
            <Input
              id="uploadTitle"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Product Review for Brand X"
            />
          </div>

          <Button onClick={uploadVideo} disabled={uploading || !selectedFile} className="w-full">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Upload className="h-4 w-4 mr-2" />
            )}
            Upload Video
          </Button>
        </div>

        {videos.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <Video className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No videos yet. Upload or add your best work above!</p>
          </div>
        )}
      </Card>
    </div>
  );
};