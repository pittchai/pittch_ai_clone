// Re-export the subscription context hook for backward compatibility
// This ensures all existing imports continue to work without changes
export { useSubscriptionContext as useSubscription, type SubscriptionData } from '@/contexts/SubscriptionContext';
