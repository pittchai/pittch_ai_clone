import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

const VISITOR_ID_KEY = 'portfolio_visitor_id';

const getVisitorId = (): string => {
  let id = localStorage.getItem(VISITOR_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(VISITOR_ID_KEY, id);
  }
  return id;
};

export const usePortfolioAnalytics = (portfolioId: string | undefined) => {
  const [viewId, setViewId] = useState<string | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const hasTrackedViewRef = useRef(false);

  // Track page view on mount
  useEffect(() => {
    if (!portfolioId || hasTrackedViewRef.current) return;

    const trackView = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('track-portfolio-analytics', {
          body: {
            type: 'view',
            portfolioId,
            visitorId: getVisitorId(),
            referrer: document.referrer || null,
            userAgent: navigator.userAgent,
          }
        });

        if (error) {
          console.error('[usePortfolioAnalytics] Error tracking view:', error);
          return;
        }

        if (data?.viewId) {
          setViewId(data.viewId);
          hasTrackedViewRef.current = true;
        }
      } catch (err) {
        console.error('[usePortfolioAnalytics] Failed to track view:', err);
      }
    };

    trackView();
  }, [portfolioId]);

  // Track session duration on page unload
  useEffect(() => {
    if (!portfolioId) return;

    const trackDuration = () => {
      if (!viewId) return;
      
      const duration = Date.now() - startTimeRef.current;
      
      // Use sendBeacon for reliable unload tracking
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/track-portfolio-analytics`;
      const body = JSON.stringify({
        type: 'duration',
        viewId,
        durationMs: duration,
      });

      navigator.sendBeacon(url, body);
    };

    window.addEventListener('beforeunload', trackDuration);
    window.addEventListener('pagehide', trackDuration);

    return () => {
      window.removeEventListener('beforeunload', trackDuration);
      window.removeEventListener('pagehide', trackDuration);
    };
  }, [viewId, portfolioId]);

  // Event tracking functions
  const trackEvent = useCallback(async (eventType: string, eventData: Record<string, unknown> = {}) => {
    if (!portfolioId) return;

    try {
      await supabase.functions.invoke('track-portfolio-analytics', {
        body: {
          type: 'event',
          portfolioId,
          viewId,
          eventType,
          eventData,
        }
      });
    } catch (err) {
      console.error('[usePortfolioAnalytics] Failed to track event:', err);
    }
  }, [portfolioId, viewId]);

  const trackContactClick = useCallback(() => {
    trackEvent('contact_click');
  }, [trackEvent]);

  const trackSocialClick = useCallback((platform: string) => {
    trackEvent('social_click', { platform });
  }, [trackEvent]);

  const trackVideoPlay = useCallback((videoId: string) => {
    trackEvent('video_play', { videoId });
  }, [trackEvent]);

  const trackViewWork = useCallback(() => {
    trackEvent('view_work_click');
  }, [trackEvent]);

  return {
    viewId,
    trackContactClick,
    trackSocialClick,
    trackVideoPlay,
    trackViewWork,
    trackEvent,
  };
};
