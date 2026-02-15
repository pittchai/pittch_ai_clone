// Partnero tracking utility
// Documentation: https://developers.partnero.com/guide/signup-tracking

// Declare the global po function
declare global {
  interface Window {
    po?: (action: string, event: string, options?: { data: Record<string, any> }) => void;
  }
}

const SIGNUP_TRACKED_KEY = 'partnero_signup_tracked';
const TRANSACTION_TRACKED_PREFIX = 'partnero_tx_';

/**
 * Check if the Partnero script is loaded
 */
const isPartneroLoaded = (): boolean => {
  return typeof window !== 'undefined' && typeof window.po === 'function';
};

/**
 * Check if signup has already been tracked for this email
 */
const hasTrackedSignup = (email: string): boolean => {
  try {
    const tracked = localStorage.getItem(SIGNUP_TRACKED_KEY);
    if (!tracked) return false;
    const emails = JSON.parse(tracked) as string[];
    return emails.includes(email.toLowerCase());
  } catch {
    return false;
  }
};

/**
 * Mark signup as tracked for this email
 */
const markSignupTracked = (email: string): void => {
  try {
    const tracked = localStorage.getItem(SIGNUP_TRACKED_KEY);
    const emails = tracked ? (JSON.parse(tracked) as string[]) : [];
    if (!emails.includes(email.toLowerCase())) {
      emails.push(email.toLowerCase());
      localStorage.setItem(SIGNUP_TRACKED_KEY, JSON.stringify(emails));
    }
  } catch {
    // Ignore storage errors
  }
};

/**
 * Check if transaction has already been tracked
 */
const hasTrackedTransaction = (transactionId: string): boolean => {
  try {
    return localStorage.getItem(`${TRANSACTION_TRACKED_PREFIX}${transactionId}`) === 'true';
  } catch {
    return false;
  }
};

/**
 * Mark transaction as tracked
 */
const markTransactionTracked = (transactionId: string): void => {
  try {
    localStorage.setItem(`${TRANSACTION_TRACKED_PREFIX}${transactionId}`, 'true');
  } catch {
    // Ignore storage errors
  }
};

/**
 * Track a customer signup with Partnero
 * Should be called after successful Supabase signup
 */
export const trackPartneroSignup = (email: string, name?: string): void => {
  try {
    if (!isPartneroLoaded()) {
      console.log('[Partnero] Script not loaded, skipping signup tracking');
      return;
    }

    if (hasTrackedSignup(email)) {
      console.log('[Partnero] Signup already tracked for:', email);
      return;
    }

    console.log('[Partnero] Tracking signup for:', email);
    
    window.po?.('customers', 'signup', {
      data: {
        key: email,
        email: email,
        ...(name && { name }),
      },
    });

    markSignupTracked(email);
    console.log('[Partnero] Signup tracked successfully');
  } catch (error) {
    console.error('[Partnero] Error tracking signup:', error);
  }
};

/**
 * Track a transaction/conversion with Partnero
 * Should be called after successful Stripe checkout
 */
export const trackPartneroTransaction = (
  transactionId: string,
  amount: number,
  customerEmail: string,
  productType?: string
): void => {
  try {
    if (!isPartneroLoaded()) {
      console.log('[Partnero] Script not loaded, skipping transaction tracking');
      return;
    }

    if (hasTrackedTransaction(transactionId)) {
      console.log('[Partnero] Transaction already tracked:', transactionId);
      return;
    }

    console.log('[Partnero] Tracking transaction:', { transactionId, amount, customerEmail });

    window.po?.('transactions', 'create', {
      data: {
        key: transactionId,
        amount: amount,
        amount_units: 'cents',
        ...(productType && { product_type: productType }),
        customer: {
          key: customerEmail,
        },
      },
    });

    markTransactionTracked(transactionId);
    console.log('[Partnero] Transaction tracked successfully');
  } catch (error) {
    console.error('[Partnero] Error tracking transaction:', error);
  }
};
