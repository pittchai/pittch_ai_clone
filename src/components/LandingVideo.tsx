import { useRef, useEffect } from "react";

interface LandingVideoProps {
  /** URL to the video file (MP4 recommended) */
  src?: string;
  /** URL to poster/thumbnail image shown before video plays */
  poster?: string;
  /** Whether to autoplay when the component mounts (will be muted) */
  autoPlay?: boolean;
  /** Additional className for the video container */
  className?: string;
  /** Called when video starts playing */
  onPlay?: () => void;
  /** Called when video ends */
  onEnded?: () => void;
}

// Placeholder video URL - replace with actual hosted video URL
const PLACEHOLDER_VIDEO_URL = "https://suvocdrkeydwzuzznwlr.supabase.co/storage/v1/object/public/content-uploads//Get Started For Free.mp4";
const PLACEHOLDER_POSTER_URL = "";

export function LandingVideo({
  src = PLACEHOLDER_VIDEO_URL,
  poster = PLACEHOLDER_POSTER_URL,
  autoPlay = false,
  className = "",
  onPlay,
  onEnded,
}: LandingVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (autoPlay && videoRef.current) {
      // Autoplay requires muted video per browser policies
      videoRef.current.muted = true;
      videoRef.current.play().catch((err) => {
        console.log("Autoplay was prevented:", err);
      });
    }
  }, [autoPlay]);

  // Show placeholder message if no video URL is configured
  if (!src) {
    return (
      <div
        className={`w-full aspect-video bg-gray-900 rounded-2xl flex flex-col items-center justify-center text-white ${className}`}
      >
        <div className="text-center p-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/10 flex items-center justify-center">
            <svg
              className="w-8 h-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <p className="text-lg font-medium mb-2">Video Coming Soon</p>
          <p className="text-sm text-white/60">
            Upload a video to the content-uploads bucket to display it here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      className={`w-full aspect-video bg-black rounded-2xl ${className}`}
      controls
      playsInline
      poster={poster || undefined}
      onPlay={onPlay}
      onEnded={onEnded}
    >
      <source src={src} type="video/mp4" />
      <source src={src} type="video/webm" />
      Your browser does not support the video tag.
    </video>
  );
}

export default LandingVideo;
