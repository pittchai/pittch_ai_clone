import { useState, useCallback } from 'react';
import { useSubscription } from '@/hooks/useSubscription';
import { UpgradeTrigger } from '@/components/upgrade/upgradeModalContent';

export type GatedAction = UpgradeTrigger;

const BLOCKED_ACTION_KEY = 'pittch_blocked_action';
const BLOCKED_ACTION_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

interface BlockedAction {
  action: GatedAction;
  context?: Record<string, any>;
  timestamp: number;
  returnPath: string;
}

interface UseActionGateReturn {
  checkAndGate: (action: GatedAction, context?: Record<string, any>) => boolean;
  showUpgradeModal: boolean;
  blockedAction: GatedAction | null;
  setShowUpgradeModal: (show: boolean) => void;
  storeBlockedAction: (action: GatedAction, context?: Record<string, any>) => void;
  clearBlockedAction: () => void;
  getStoredBlockedAction: () => BlockedAction | null;
}

export function useActionGate(): UseActionGateReturn {
  const { isFreeUser, remaining, isPaid, isTrial, isStarterTrial } = useSubscription();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [blockedAction, setBlockedAction] = useState<GatedAction | null>(null);

  const storeBlockedAction = useCallback((action: GatedAction, context?: Record<string, any>) => {
    const blockedActionData: BlockedAction = {
      action,
      context,
      timestamp: Date.now(),
      returnPath: window.location.pathname + window.location.search
    };
    try {
      localStorage.setItem(BLOCKED_ACTION_KEY, JSON.stringify(blockedActionData));
    } catch (e) {
      console.warn('Failed to store blocked action:', e);
    }
  }, []);

  const clearBlockedAction = useCallback(() => {
    try {
      localStorage.removeItem(BLOCKED_ACTION_KEY);
    } catch (e) {
      console.warn('Failed to clear blocked action:', e);
    }
  }, []);

  const getStoredBlockedAction = useCallback((): BlockedAction | null => {
    try {
      const stored = localStorage.getItem(BLOCKED_ACTION_KEY);
      if (!stored) return null;
      
      const data: BlockedAction = JSON.parse(stored);
      // Check if expired
      if (Date.now() - data.timestamp > BLOCKED_ACTION_EXPIRY_MS) {
        localStorage.removeItem(BLOCKED_ACTION_KEY);
        return null;
      }
      return data;
    } catch (e) {
      console.warn('Failed to get blocked action:', e);
      return null;
    }
  }, []);

  const checkAndGate = useCallback((action: GatedAction, context?: Record<string, any>): boolean => {
    // Paid users (including trial) can execute all actions
    if (isPaid || isTrial || isStarterTrial) {
      // Special case: AI credits exhausted for everyone
      if (action === 'ai_credits' && remaining.aiCredits <= 0) {
        setBlockedAction(action);
        storeBlockedAction(action, context);
        setShowUpgradeModal(true);
        return false;
      }
      return true;
    }

    // Free users are blocked from execution actions
    if (isFreeUser) {
      setBlockedAction(action);
      storeBlockedAction(action, context);
      setShowUpgradeModal(true);
      return false;
    }

    return true;
  }, [isFreeUser, isPaid, isTrial, isStarterTrial, remaining.aiCredits, storeBlockedAction]);

  return {
    checkAndGate,
    showUpgradeModal,
    blockedAction,
    setShowUpgradeModal,
    storeBlockedAction,
    clearBlockedAction,
    getStoredBlockedAction
  };
}
