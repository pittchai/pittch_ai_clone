import { useState, useCallback } from 'react';
import { UPLOAD_LIMITS } from '@/constants/upload-limits';

interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  meetsTarget: boolean;
  targetSize: number;
}

interface UseVideoCompressionReturn {
  compress: (file: File, targetSizeMB?: number) => Promise<CompressionResult>;
  isCompressing: boolean;
  progress: number;
}

export function useVideoCompression(): UseVideoCompressionReturn {
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState(0);

  const compress = useCallback(async (file: File, targetSizeMB: number = UPLOAD_LIMITS.VIDEO_MAX_VISION_MB): Promise<CompressionResult> => {
    setIsCompressing(true);
    setProgress(0);

    const originalSize = file.size;
    const originalSizeMB = originalSize / (1024 * 1024);
    const targetBytes = targetSizeMB * 1024 * 1024;

    // If file is already small enough, return as-is
    if (originalSizeMB <= targetSizeMB) {
      setIsCompressing(false);
      setProgress(100);
      return {
        file,
        originalSize,
        compressedSize: originalSize,
        compressionRatio: 1,
        meetsTarget: true,
        targetSize: targetBytes,
      };
    }

    try {
      // Create video element to read the source
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      
      const videoUrl = URL.createObjectURL(file);
      video.src = videoUrl;

      // Wait for video metadata to load
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Failed to load video'));
      });

      // Calculate target bitrate based on desired file size with safety margin
      const duration = video.duration;
      const compressionTarget = targetSizeMB * UPLOAD_LIMITS.VIDEO_COMPRESSION_TARGET_MARGIN;
      const compressionTargetBytes = compressionTarget * 1024 * 1024;
      const targetBitrate = Math.floor((compressionTargetBytes * 8) / duration * 0.7); // 70% of theoretical max for safety

      // Determine output dimensions (scale down more aggressively for small targets)
      let outputWidth = video.videoWidth;
      let outputHeight = video.videoHeight;
      
      // More aggressive scaling for small target sizes
      const scaleFactor = Math.min(1, Math.sqrt(compressionTarget / originalSizeMB));
      if (scaleFactor < 1) {
        outputWidth = Math.floor(video.videoWidth * scaleFactor);
        outputHeight = Math.floor(video.videoHeight * scaleFactor);
        // Ensure dimensions are even (required for many codecs)
        outputWidth = outputWidth - (outputWidth % 2);
        outputHeight = outputHeight - (outputHeight % 2);
        // Minimum dimensions
        outputWidth = Math.max(outputWidth, 320);
        outputHeight = Math.max(outputHeight, 180);
      }

      // Create canvas for frame capture
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext('2d')!;

      // Use MediaRecorder for compression
      const stream = canvas.captureStream(30); // 30 FPS
      
      // Try to capture audio if available
      try {
        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        source.connect(audioCtx.destination);
        
        dest.stream.getAudioTracks().forEach(track => {
          stream.addTrack(track);
        });
      } catch {
        // Audio capture not supported or video has no audio
        console.log('Audio capture not available, proceeding without audio');
      }

      // Configure MediaRecorder with target bitrate
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';

      // Lower bitrate cap for small target sizes (4MB or less)
      const bitrateCap = targetSizeMB <= 5 ? 1500000 : 2500000;
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: Math.min(targetBitrate, bitrateCap),
      });

      const chunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      // Start recording
      mediaRecorder.start(100); // Capture in 100ms chunks

      // Play video and capture frames
      video.currentTime = 0;
      await video.play();

      // Update progress during playback
      const progressInterval = setInterval(() => {
        const currentProgress = Math.min(95, (video.currentTime / duration) * 100);
        setProgress(currentProgress);
      }, 100);

      // Wait for video to finish playing
      await new Promise<void>((resolve) => {
        video.onended = () => resolve();
        
        // Draw frames to canvas during playback
        const drawFrame = () => {
          if (!video.paused && !video.ended) {
            ctx.drawImage(video, 0, 0, outputWidth, outputHeight);
            requestAnimationFrame(drawFrame);
          }
        };
        drawFrame();
      });

      clearInterval(progressInterval);

      // Stop recording
      mediaRecorder.stop();

      // Wait for all data to be available
      const compressedBlob = await new Promise<Blob>((resolve) => {
        mediaRecorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      // Clean up
      URL.revokeObjectURL(videoUrl);
      video.remove();
      canvas.remove();

      // Create new file from compressed blob
      const compressedFile = new File(
        [compressedBlob],
        file.name.replace(/\.[^.]+$/, '.webm'),
        { type: mimeType }
      );

      setProgress(100);
      setIsCompressing(false);

      return {
        file: compressedFile,
        originalSize,
        compressedSize: compressedFile.size,
        compressionRatio: originalSize / compressedFile.size,
        meetsTarget: compressedFile.size <= targetBytes,
        targetSize: targetBytes,
      };
    } catch (error) {
      console.error('Compression failed:', error);
      setIsCompressing(false);
      setProgress(0);
      
      // Return original file if compression fails
      return {
        file,
        originalSize,
        compressedSize: originalSize,
        compressionRatio: 1,
        meetsTarget: false,
        targetSize: targetSizeMB * 1024 * 1024,
      };
    }
  }, []);

  return { compress, isCompressing, progress };
}
