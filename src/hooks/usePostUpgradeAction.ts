import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '@/hooks/useSubscription';
import { toast } from 'sonner';

const BLOCKED_ACTION_KEY = 'pittch_blocked_action';
const BLOCKED_ACTION_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes
const POST_UPGRADE_HANDLED_KEY = 'pittch_post_upgrade_handled';

interface BlockedAction {
  action: string;
  context?: Record<string, any>;
  timestamp: number;
  returnPath: string;
}

/**
 * Hook to handle post-upgrade behavior:
 * 1. Shows success banner
 * 2. Redirects to the original blocked action path
 * 3. Clears the stored action
 * 
 * This should be used in SubscriptionGuard or a top-level component
 */
export function usePostUpgradeAction() {
  const navigate = useNavigate();
  const { hasActiveAccess, isFreeUser, isPaid, loading, initialSyncComplete } = useSubscription();
  const hasHandled = useRef(false);

  useEffect(() => {
    // Only run after subscription data is loaded
    if (loading || !initialSyncComplete) return;
    
    // Only for paid users (just upgraded)
    if (!hasActiveAccess || isFreeUser || !isPaid) return;
    
    // Prevent running multiple times
    if (hasHandled.current) return;
    
    // Check if we already handled this session
    const handledKey = sessionStorage.getItem(POST_UPGRADE_HANDLED_KEY);
    if (handledKey) return;

    try {
      const stored = localStorage.getItem(BLOCKED_ACTION_KEY);
      if (!stored) return;
      
      const data: BlockedAction = JSON.parse(stored);
      
      // Check if expired
      if (Date.now() - data.timestamp > BLOCKED_ACTION_EXPIRY_MS) {
        localStorage.removeItem(BLOCKED_ACTION_KEY);
        return;
      }
      
      hasHandled.current = true;
      sessionStorage.setItem(POST_UPGRADE_HANDLED_KEY, 'true');
      
      // Clear the blocked action
      localStorage.removeItem(BLOCKED_ACTION_KEY);
      
      // Show success banner
      toast.success('You are upgraded. Start pitching.', {
        duration: 5000,
        description: getActionDescription(data.action),
      });
      
      // Navigate back to the original path
      if (data.returnPath && data.returnPath !== window.location.pathname) {
        // Small delay to let the toast show
        setTimeout(() => {
          navigate(data.returnPath, { replace: true });
        }, 500);
      }
    } catch (e) {
      console.warn('Failed to process post-upgrade action:', e);
    }
  }, [hasActiveAccess, isFreeUser, isPaid, loading, initialSyncComplete, navigate]);
}

function getActionDescription(action: string): string {
  switch (action) {
    case 'unlock_email':
      return 'You can now unlock brand emails.';
    case 'send_pitch':
      return 'You can now send pitches to brands.';
    case 'connect_gmail':
      return 'You can now connect your Gmail.';
    case 'launch_campaign':
      return 'You can now launch your campaigns.';
    case 'send_invoice':
      return 'You can now send invoices.';
    case 'export_contacts':
      return 'You can now export your contacts.';
    case 'ai_credits':
      return 'You now have unlimited AI credits.';
    default:
      return 'All features are now unlocked.';
  }
}
