import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface UnlockedEmail {
  id: string;
  email: string;
  brand_name: string | null;
  unlocked_at: string;
}

interface UseUnlockedEmailsReturn {
  unlockedEmails: Set<string>;
  unlockedEmailsList: UnlockedEmail[];
  contactedEmails: Set<string>;
  loading: boolean;
  error: string | null;
  isUnlocked: (email: string) => boolean;
  isContacted: (email: string) => boolean;
  unlockEmails: (emails: Array<{ email: string; brandName: string }>) => Promise<{
    success: boolean;
    unlocked: number;
    alreadyUnlocked: number;
    message: string;
    remaining?: { daily: number; monthly: number };
    error?: string;
  }>;
  refetch: () => Promise<void>;
  // Batch check for visible brands optimization
  checkBatchStatus: (emails: string[]) => {
    unlocked: Set<string>;
    contacted: Set<string>;
  };
}

export const useUnlockedEmails = (): UseUnlockedEmailsReturn => {
  const [unlockedEmailsList, setUnlockedEmailsList] = useState<UnlockedEmail[]>([]);
  const [unlockedEmails, setUnlockedEmails] = useState<Set<string>>(new Set());
  const [contactedEmails, setContactedEmails] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUnlockedEmails = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setUnlockedEmails(new Set());
        setContactedEmails(new Set());
        setUnlockedEmailsList([]);
        setLoading(false);
        return;
      }

      // Fetch explicitly unlocked emails
      const { data: unlockedData, error: fetchError } = await supabase
        .from('unlocked_emails')
        .select('*')
        .eq('user_id', user.id)
        .order('unlocked_at', { ascending: false });

      if (fetchError) {
        console.error('[useUnlockedEmails] Fetch error:', fetchError);
        setError(fetchError.message);
        return;
      }

      // Fetch previously contacted emails (from email_sequences with sent_at)
      // Filter by user's campaigns only for performance
      const { data: userCampaigns } = await supabase
        .from('campaigns')
        .select('id')
        .eq('user_id', user.id);
      
      const campaignIds = (userCampaigns || []).map(c => c.id);
      
      let contactedData: any[] = [];
      if (campaignIds.length > 0) {
        const { data, error: contactedError } = await supabase
          .from('email_sequences')
          .select(`
            brand_id,
            sent_at,
            brands!inner(decision_maker_email)
          `)
          .in('campaign_id', campaignIds)
          .not('sent_at', 'is', null);

        if (contactedError) {
          console.error('[useUnlockedEmails] Contacted fetch error:', contactedError);
        } else {
          contactedData = data || [];
        }
      }

      // Build sets with lowercase emails for consistent matching
      const explicitlyUnlocked = new Set((unlockedData || []).map(item => item.email.toLowerCase()));
      const contacted = new Set(
        (contactedData || [])
          .filter((item: any) => item.brands?.decision_maker_email)
          .map((item: any) => item.brands.decision_maker_email.toLowerCase())
      );

      setUnlockedEmails(explicitlyUnlocked);
      setContactedEmails(contacted);
      setUnlockedEmailsList(unlockedData || []);
      setError(null);
    } catch (err) {
      console.error('[useUnlockedEmails] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch unlocked emails');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUnlockedEmails();
  }, [fetchUnlockedEmails]);

  // Email is "unlocked" if either explicitly unlocked OR previously contacted
  const isUnlocked = useCallback((email: string): boolean => {
    const normalized = email.toLowerCase();
    return unlockedEmails.has(normalized) || contactedEmails.has(normalized);
  }, [unlockedEmails, contactedEmails]);

  // Check if email was previously contacted (grandfathered)
  const isContacted = useCallback((email: string): boolean => {
    return contactedEmails.has(email.toLowerCase());
  }, [contactedEmails]);

  // Optimized batch check for visible brands - returns status for multiple emails at once
  const checkBatchStatus = useCallback((emails: string[]): {
    unlocked: Set<string>;
    contacted: Set<string>;
  } => {
    const unlockedResult = new Set<string>();
    const contactedResult = new Set<string>();
    
    for (const email of emails) {
      if (!email) continue;
      const normalized = email.toLowerCase();
      if (unlockedEmails.has(normalized) || contactedEmails.has(normalized)) {
        unlockedResult.add(normalized);
      }
      if (contactedEmails.has(normalized)) {
        contactedResult.add(normalized);
      }
    }
    
    return { unlocked: unlockedResult, contacted: contactedResult };
  }, [unlockedEmails, contactedEmails]);

  const unlockEmails = useCallback(async (
    emails: Array<{ email: string; brandName: string }>
  ): Promise<{
    success: boolean;
    unlocked: number;
    alreadyUnlocked: number;
    message: string;
    remaining?: { daily: number; monthly: number };
    error?: string;
  }> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('unlock-emails', {
        headers: session?.access_token 
          ? { Authorization: `Bearer ${session.access_token}` } 
          : undefined,
        body: { emails }
      });

      if (error) {
        // Try to parse error body
        let errorMessage = error.message;
        try {
          if ('context' in error && error.context) {
            const errorBody = await (error.context as Response).json();
            errorMessage = errorBody.message || errorBody.error || error.message;
            return {
              success: false,
              unlocked: 0,
              alreadyUnlocked: 0,
              message: errorMessage,
              error: errorBody.code || 'ERROR'
            };
          }
        } catch {
          // Use original error
        }
        throw new Error(errorMessage);
      }

      if (data.error) {
        return {
          success: false,
          unlocked: 0,
          alreadyUnlocked: 0,
          message: data.message || data.error,
          error: data.code || 'ERROR'
        };
      }

      // Refresh the list after successful unlock
      await fetchUnlockedEmails();

      return {
        success: true,
        unlocked: data.unlocked || 0,
        alreadyUnlocked: data.alreadyUnlocked || 0,
        message: data.message || `Unlocked ${data.unlocked} emails`,
        remaining: data.remaining
      };
    } catch (err) {
      console.error('[useUnlockedEmails] Unlock error:', err);
      return {
        success: false,
        unlocked: 0,
        alreadyUnlocked: 0,
        message: err instanceof Error ? err.message : 'Failed to unlock emails',
        error: 'ERROR'
      };
    }
  }, [fetchUnlockedEmails]);

  return {
    unlockedEmails,
    unlockedEmailsList,
    contactedEmails,
    loading,
    error,
    isUnlocked,
    isContacted,
    unlockEmails,
    refetch: fetchUnlockedEmails,
    checkBatchStatus
  };
};
