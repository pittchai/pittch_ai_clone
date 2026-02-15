import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface Brand {
  id: string;
  name: string;
  logo_url: string | null;
  website: string | null;
  category: string;
  decision_maker_name: string | null;
  decision_maker_email: string | null;
  decision_maker_title: string | null;
  region: string | null;
  campaign_id: string;
  created_at: string | null;
}

interface UsePaginatedBrandsOptions {
  campaignId: string;
  searchQuery?: string;
  region?: string;
  lockStatus?: 'all' | 'locked' | 'unlocked' | 'contacted';
  enabled?: boolean;
  limit?: number;
}

interface UsePaginatedBrandsReturn {
  brands: Brand[];
  isLoading: boolean;
  refetch: () => Promise<void>;
  hasData: boolean;
  page: number;
  setPage: (page: number) => void;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function usePaginatedBrands({
  campaignId,
  searchQuery = '',
  region,
  lockStatus = 'all',
  enabled = true,
  limit = 20,
}: UsePaginatedBrandsOptions): UsePaginatedBrandsReturn {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasData, setHasData] = useState(false);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  
  // Track current filter values to detect changes
  const filtersRef = useRef({ searchQuery, region, lockStatus });

  // Get current user ID for lock status filtering
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
    };
    getUser();
  }, []);

  const fetchBrands = useCallback(async () => {
    if (!campaignId || !enabled) return;

    setIsLoading(true);

    try {
      const offset = (page - 1) * limit;
      
      // Pre-fetch filter data for lock status
      let unlockedEmailsList: string[] = [];
      let contactedBrandIds: string[] = [];
      
      if (lockStatus !== 'all' && userId) {
        // Fetch unlocked emails for current user
        const { data: unlockedData } = await supabase
          .from('unlocked_emails')
          .select('email')
          .eq('user_id', userId);
        
        unlockedEmailsList = (unlockedData || []).map(u => u.email).filter(Boolean);
        
        // Fetch contacted brand IDs (brands with sent emails in this campaign)
        const { data: contactedData } = await supabase
          .from('email_sequences')
          .select('brand_id')
          .eq('campaign_id', campaignId)
          .not('sent_at', 'is', null);
        
        contactedBrandIds = [...new Set((contactedData || []).map(c => c.brand_id).filter(Boolean))];
      }
      
      // For 'locked' status, we need a different approach:
      // Fetch more than needed and filter, keeping pagination accurate
      if (lockStatus === 'locked' && userId) {
        // Fetch ALL brand IDs first to get accurate count, then paginate
        let allBrandsQuery = supabase
          .from('brands')
          .select('id, name, logo_url, website, category, decision_maker_name, decision_maker_email, decision_maker_title, region, campaign_id, created_at')
          .eq('campaign_id', campaignId)
          .order('created_at', { ascending: false });
        
        if (searchQuery.trim()) {
          const search = searchQuery.trim();
          allBrandsQuery = allBrandsQuery.or(
            `name.ilike.%${search}%,decision_maker_name.ilike.%${search}%,decision_maker_email.ilike.%${search}%,website.ilike.%${search}%`
          );
        }
        
        if (region && region !== 'All') {
          allBrandsQuery = allBrandsQuery.eq('region', region);
        }
        
        const { data: allBrands, error } = await allBrandsQuery;
        
        if (error) {
          console.error('[usePaginatedBrands] Fetch error:', error);
          setIsLoading(false);
          return;
        }
        
        // Filter to only locked brands (not unlocked AND not contacted)
        const lockedBrands = (allBrands || []).filter(brand => {
          const email = brand.decision_maker_email;
          if (!email) return true; // No email = consider locked
          const isUnlocked = unlockedEmailsList.includes(email);
          const isContacted = contactedBrandIds.includes(brand.id);
          return !isUnlocked && !isContacted;
        });
        
        // Apply pagination to filtered results
        const paginatedBrands = lockedBrands.slice(offset, offset + limit);
        const hasMore = lockedBrands.length > offset + limit;
        
        setBrands(paginatedBrands);
        setHasNextPage(hasMore);
        setHasData(true);
        setIsLoading(false);
        return;
      }
      
      // For 'unlocked' status - unlocked but not contacted
      if (lockStatus === 'unlocked' && userId) {
        if (unlockedEmailsList.length === 0) {
          setBrands([]);
          setHasNextPage(false);
          setHasData(true);
          setIsLoading(false);
          return;
        }
        
        let query = supabase
          .from('brands')
          .select('*')
          .eq('campaign_id', campaignId)
          .in('decision_maker_email', unlockedEmailsList)
          .order('created_at', { ascending: false });
        
        if (searchQuery.trim()) {
          const search = searchQuery.trim();
          query = query.or(
            `name.ilike.%${search}%,decision_maker_name.ilike.%${search}%,decision_maker_email.ilike.%${search}%,website.ilike.%${search}%`
          );
        }
        
        if (region && region !== 'All') {
          query = query.eq('region', region);
        }
        
        const { data, error } = await query;
        
        if (error) {
          console.error('[usePaginatedBrands] Fetch error:', error);
          setIsLoading(false);
          return;
        }
        
        // Exclude contacted brands
        const unlockedNotContacted = (data || []).filter(brand => 
          !contactedBrandIds.includes(brand.id)
        );
        
        const paginatedBrands = unlockedNotContacted.slice(offset, offset + limit);
        const hasMore = unlockedNotContacted.length > offset + limit;
        
        setBrands(paginatedBrands);
        setHasNextPage(hasMore);
        setHasData(true);
        setIsLoading(false);
        return;
      }
      
      // For 'contacted' status
      if (lockStatus === 'contacted' && userId) {
        if (contactedBrandIds.length === 0) {
          setBrands([]);
          setHasNextPage(false);
          setHasData(true);
          setIsLoading(false);
          return;
        }
        
        let query = supabase
          .from('brands')
          .select('*')
          .eq('campaign_id', campaignId)
          .in('id', contactedBrandIds)
          .order('created_at', { ascending: false });
        
        if (searchQuery.trim()) {
          const search = searchQuery.trim();
          query = query.or(
            `name.ilike.%${search}%,decision_maker_name.ilike.%${search}%,decision_maker_email.ilike.%${search}%,website.ilike.%${search}%`
          );
        }
        
        if (region && region !== 'All') {
          query = query.eq('region', region);
        }
        
        query = query.range(offset, offset + limit);
        
        const { data, error } = await query;
        
        if (error) {
          console.error('[usePaginatedBrands] Fetch error:', error);
          setIsLoading(false);
          return;
        }
        
        const hasMore = (data?.length || 0) > limit;
        setBrands((data || []).slice(0, limit));
        setHasNextPage(hasMore);
        setHasData(true);
        setIsLoading(false);
        return;
      }
      
      // Default: 'all' status - fetch brands and sort unlocked to top
      // First, fetch unlock status data so we can sort properly
      let unlockedEmailsForSort: string[] = [];
      let contactedBrandIdsForSort: string[] = [];
      
      if (userId) {
        // Fetch unlocked emails for current user
        const { data: unlockedData } = await supabase
          .from('unlocked_emails')
          .select('email')
          .eq('user_id', userId);
        
        unlockedEmailsForSort = (unlockedData || []).map(u => u.email).filter(Boolean);
        
        // Fetch contacted brand IDs (brands with sent emails in this campaign)
        const { data: contactedData } = await supabase
          .from('email_sequences')
          .select('brand_id')
          .eq('campaign_id', campaignId)
          .not('sent_at', 'is', null);
        
        contactedBrandIdsForSort = [...new Set((contactedData || []).map(c => c.brand_id).filter(Boolean))];
      }
      
      let query = supabase
        .from('brands')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit);

      if (searchQuery.trim()) {
        const search = searchQuery.trim();
        query = query.or(
          `name.ilike.%${search}%,decision_maker_name.ilike.%${search}%,decision_maker_email.ilike.%${search}%,website.ilike.%${search}%`
        );
      }

      if (region && region !== 'All') {
        query = query.eq('region', region);
      }

      const { data, error } = await query;

      if (error) {
        console.error('[usePaginatedBrands] Fetch error:', error);
        setIsLoading(false);
        return;
      }

      // Sort brands: unlocked (not contacted) first, then contacted, then locked
      const sortedData = (data || []).slice(0, limit).sort((a, b) => {
        const aEmail = a.decision_maker_email;
        const bEmail = b.decision_maker_email;
        
        const aUnlocked = aEmail && unlockedEmailsForSort.includes(aEmail);
        const bUnlocked = bEmail && unlockedEmailsForSort.includes(bEmail);
        const aContacted = contactedBrandIdsForSort.includes(a.id);
        const bContacted = contactedBrandIdsForSort.includes(b.id);
        
        // Priority: unlocked (not contacted) = 0, contacted = 1, locked = 2
        const getPriority = (unlocked: boolean, contacted: boolean) => {
          if (unlocked && !contacted) return 0;
          if (contacted) return 1;
          return 2;
        };
        
        const aPriority = getPriority(!!aUnlocked, aContacted);
        const bPriority = getPriority(!!bUnlocked, bContacted);
        
        return aPriority - bPriority;
      });

      const hasMore = (data?.length || 0) > limit;
      setBrands(sortedData);
      setHasNextPage(hasMore);
      setHasData(true);
    } catch (err) {
      console.error('[usePaginatedBrands] Error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [campaignId, searchQuery, region, lockStatus, enabled, page, limit, userId]);

  // Reset to page 1 and refetch when filters change
  useEffect(() => {
    const filtersChanged = 
      filtersRef.current.searchQuery !== searchQuery || 
      filtersRef.current.region !== region ||
      filtersRef.current.lockStatus !== lockStatus;
    
    if (filtersChanged) {
      filtersRef.current = { searchQuery, region, lockStatus };
      setPage(1);
      setBrands([]);
      setHasData(false);
    }
  }, [searchQuery, region, lockStatus]);

  // Fetch when page changes or initial load
  useEffect(() => {
    if (enabled && campaignId && userId !== null) {
      fetchBrands();
    }
  }, [enabled, campaignId, page, fetchBrands, userId]);

  const refetch = useCallback(async () => {
    setBrands([]);
    await fetchBrands();
  }, [fetchBrands]);

  return {
    brands,
    isLoading,
    refetch,
    hasData,
    page,
    setPage,
    hasNextPage,
    hasPrevPage: page > 1,
  };
}
