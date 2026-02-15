/**
 * Google Tag Manager Enhanced Ecommerce Tracking Utility
 * Provides functions for tracking purchase events with Enhanced Conversions support
 */

// Types for GTM Enhanced Ecommerce
interface GTMPurchaseItem {
  item_id: string;
  item_name: string;
  item_brand: string;
  item_category: string;
  price: number;
  quantity: number;
}

interface GTMPurchaseData {
  transactionId: string;
  value: number;
  currency: string;
  items: GTMPurchaseItem[];
  userEmail?: string;
  userName?: string;
}

/**
 * SHA256 hash function for PII (Enhanced Conversions)
 * Google Ads Enhanced Conversions requires hashed user data
 */
async function sha256(str: string): Promise<string> {
  if (!str) return '';
  
  const normalized = str.toLowerCase().trim();
  const msgBuffer = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Track a purchase event to GTM with Enhanced Ecommerce data
 * Follows GA4 Enhanced Ecommerce schema and includes user_data for Enhanced Conversions
 */
export async function trackGTMPurchase(data: GTMPurchaseData): Promise<void> {
  if (typeof window === 'undefined' || !window.dataLayer) {
    console.log('[GTM] dataLayer not available, skipping purchase tracking');
    return;
  }

  try {
    // Build user_data object with hashed PII for Enhanced Conversions
    const userData: Record<string, any> = {};
    
    if (data.userEmail) {
      userData.sha256_email_address = await sha256(data.userEmail);
    }
    
    if (data.userName) {
      // Split name into first/last if possible
      const nameParts = data.userName.trim().split(/\s+/);
      if (nameParts.length >= 1) {
        userData.address = {
          sha256_first_name: await sha256(nameParts[0]),
        };
        if (nameParts.length >= 2) {
          userData.address.sha256_last_name = await sha256(nameParts[nameParts.length - 1]);
        }
      }
    }

    // Clear ecommerce first (per GTM best practices)
    window.dataLayer.push({ ecommerce: null });

    // Push purchase event with user_data and ecommerce
    window.dataLayer.push({
      event: 'purchase',
      user_data: Object.keys(userData).length > 0 ? userData : undefined,
      ecommerce: {
        transaction_id: data.transactionId,
        value: data.value,
        currency: data.currency,
        items: data.items
      },
      // TikTok additional fields (if TikTok pixel is configured via GTM)
      tt_external_id: data.userEmail ? await sha256(data.userEmail) : undefined,
      tt_content_type: 'product'
    });

    console.log('[GTM] Purchase event pushed:', {
      transaction_id: data.transactionId,
      value: data.value,
      currency: data.currency,
      items_count: data.items.length,
      has_user_data: Object.keys(userData).length > 0
    });
  } catch (error) {
    console.error('[GTM] Error tracking purchase:', error);
  }
}

/**
 * Track a trial start event (similar to purchase but with nominal value)
 */
export async function trackGTMTrialStart(data: {
  transactionId: string;
  planName: string;
  planId: string;
  userEmail?: string;
  userName?: string;
}): Promise<void> {
  return trackGTMPurchase({
    transactionId: data.transactionId,
    value: 1, // Nominal $1 value for trial tracking
    currency: 'USD',
    items: [{
      item_id: data.planId,
      item_name: `${data.planName} Trial`,
      item_brand: 'Pittch',
      item_category: 'Subscription - Trial',
      price: 1,
      quantity: 1
    }],
    userEmail: data.userEmail,
    userName: data.userName
  });
}
