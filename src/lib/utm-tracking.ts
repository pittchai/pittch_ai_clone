import { supabase } from "@/integrations/supabase/client";

const UTM_STORAGE_KEY = "pittch_utm_data";
const UTM_EXPIRY_DAYS = 30;

export interface UtmData {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer_url: string | null;
  landing_page: string | null;
  captured_at: string;
}

/**
 * Capture UTM parameters from the current URL and store them in localStorage
 */
export function captureUtmParams(): void {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    
    const utmSource = urlParams.get("utm_source");
    const utmMedium = urlParams.get("utm_medium");
    const utmCampaign = urlParams.get("utm_campaign");
    const utmContent = urlParams.get("utm_content");
    const utmTerm = urlParams.get("utm_term");
    
    // Check for existing data - don't overwrite if we already have tracking info
    const existingData = getStoredUtmData();
    
    // If UTM params exist, always capture (overwrite existing)
    if (utmSource || utmMedium || utmCampaign || utmContent || utmTerm) {
      const utmData: UtmData = {
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_content: utmContent,
        utm_term: utmTerm,
        referrer_url: document.referrer || null,
        landing_page: window.location.pathname,
        captured_at: new Date().toISOString(),
      };
      localStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utmData));
      console.log("[UTM] Captured UTM data:", utmData);
      return;
    }
    
    // No UTM params - still ALWAYS capture landing page if no existing data
    if (!existingData) {
      const landingData: UtmData = {
        utm_source: null,
        utm_medium: null,
        utm_campaign: null,
        utm_content: null,
        utm_term: null,
        referrer_url: document.referrer || null,
        landing_page: window.location.pathname,
        captured_at: new Date().toISOString(),
      };
      localStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(landingData));
      console.log("[UTM] Captured landing page:", landingData);
    }
  } catch (error) {
    console.error("[UTM] Error capturing UTM params:", error);
  }
}

/**
 * Get stored UTM data from localStorage
 * Returns null if no data exists or data has expired
 */
export function getStoredUtmData(): UtmData | null {
  try {
    const stored = localStorage.getItem(UTM_STORAGE_KEY);
    if (!stored) return null;
    
    const data: UtmData = JSON.parse(stored);
    
    // Check if data has expired (30 days)
    const capturedAt = new Date(data.captured_at);
    const now = new Date();
    const daysDiff = (now.getTime() - capturedAt.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysDiff > UTM_EXPIRY_DAYS) {
      clearUtmData();
      return null;
    }
    
    return data;
  } catch (error) {
    console.error("[UTM] Error reading stored UTM data:", error);
    return null;
  }
}

/**
 * Clear UTM data from localStorage
 */
export function clearUtmData(): void {
  try {
    localStorage.removeItem(UTM_STORAGE_KEY);
  } catch (error) {
    console.error("[UTM] Error clearing UTM data:", error);
  }
}

/**
 * Persist UTM data to the user's profile via Edge Function
 * Uses server-side persistence to bypass RLS timing issues
 * Returns detailed result for retry logic
 */
export async function persistUtmToProfile(_userId?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const utmData = getStoredUtmData();
    if (!utmData) {
      console.log("[UTM] No UTM data to persist - localStorage empty");
      return { success: false, error: 'no_data' };
    }
    
    console.log("[UTM] Calling edge function to persist UTM data:", {
      landing_page: utmData.landing_page,
      utm_source: utmData.utm_source,
      referrer_url: utmData.referrer_url,
    });
    
    const { data, error } = await supabase.functions.invoke('persist-utm-data', {
      body: {
        utmSource: utmData.utm_source,
        utmMedium: utmData.utm_medium,
        utmCampaign: utmData.utm_campaign,
        utmContent: utmData.utm_content,
        utmTerm: utmData.utm_term,
        referrerUrl: utmData.referrer_url,
        landingPage: utmData.landing_page,
      },
    });
    
    if (error) {
      console.error("[UTM] Edge function error:", error);
      return { success: false, error: error.message };
    }
    
    if (data?.success) {
      console.log("[UTM] Successfully persisted UTM data via edge function");
      // Clear localStorage after successful persist
      clearUtmData();
      return { success: true };
    }
    
    console.error("[UTM] Edge function returned error:", data?.error);
    return { success: false, error: data?.error || 'Unknown error' };
  } catch (error) {
    console.error("[UTM] Exception persisting UTM data:", error);
    return { success: false, error: String(error) };
  }
}
