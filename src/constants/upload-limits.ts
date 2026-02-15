export const UPLOAD_LIMITS = {
  VIDEO_MAX_UPLOAD_MB: 20,        // Max upload to storage
  VIDEO_MAX_VISION_MB: 4,         // Max for AI visual analysis (edge function memory limit)
  VIDEO_COMPRESSION_SUGGEST_MB: 4,
  VIDEO_COMPRESSION_TARGET_MARGIN: 0.9, // Target 90% of limit for safety margin
  SUPPORTED_VIDEO_TYPES: ['video/mp4', 'video/quicktime', 'video/webm'],
  SUPPORTED_EXTENSIONS: ['.mp4', '.mov', '.webm'],
} as const;
