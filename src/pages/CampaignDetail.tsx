import { useRef, useCallback, useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Users, Mail, MessageSquare, CheckCircle2, Lock, LockOpen, Globe, Search, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { toast } from "sonner";
import AddBrandDialog from "@/components/campaign/AddBrandDialog";
import CampaignPortfolioTab from "@/components/campaign/CampaignPortfolioTab";
import EmailCampaignDialog from "@/components/campaign/EmailCampaignDialog";
import UsageStats from "@/components/UsageStats";
import EmailSequenceAnalytics from "@/components/campaign/EmailSequenceAnalytics";
import CampaignConversations from "@/components/campaign/CampaignConversations";
import { useSubscription } from "@/hooks/useSubscription";
import DealAmountDialog from "@/components/DealAmountDialog";
import { useUnlockedEmails } from "@/hooks/useUnlockedEmails";
import { usePaginatedBrands } from "@/hooks/usePaginatedBrands";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import UnlockEmailsDialog from "@/components/campaign/UnlockEmailsDialog";
import BrandCard from "@/components/campaign/BrandCard";
import BrandCardSkeleton from "@/components/campaign/BrandCardSkeleton";
import BrandDetailDialog from "@/components/campaign/BrandDetailDialog";
import { useActionGate } from "@/hooks/useActionGate";
import UpgradeModal from "@/components/upgrade/UpgradeModal";

const statusOptions = [
  { value: 'lead', label: 'Lead' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'negotiating', label: 'Negotiating' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];

const regionOptions = [
  { value: 'North America', label: '🇺🇸 North America' },
  { value: 'South America', label: '🇧🇷 South America' },
  { value: 'Europe', label: '🇪🇺 Europe' },
  { value: 'Asia', label: '🌏 Asia' },
  { value: 'Australia & Oceania', label: '🇦🇺 Australia & Oceania' },
  { value: 'Middle East', label: '🇦🇪 Middle East' },
  { value: 'Africa', label: '🌍 Africa' },
];



const CampaignDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isGeneratingLeads, setIsGeneratingLeads] = useState(false);
  const [campaign, setCampaign] = useState<any>(null);
  const [brandDeals, setBrandDeals] = useState<Record<string, any>>({});
  const [addBrandOpen, setAddBrandOpen] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [singleBrandToSend, setSingleBrandToSend] = useState<any | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState({
    brandsFound: 0,
    emailsSent: 0,
    responses: 0,
    dealsWon: 0
  });
  const [includePortfolioLink, setIncludePortfolioLink] = useState(true);
  const [useExternalPortfolio, setUseExternalPortfolio] = useState(false);
  const [externalPortfolioUrl, setExternalPortfolioUrl] = useState("");
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);
  
  // Search and filter state
  const [brandSearchQuery, setBrandSearchQuery] = useState<string>('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const [filterRegion, setFilterRegion] = useState<string>('All');
  const [filterContactStatus, setFilterContactStatus] = useState<string>('All');
  
  // Debounce search query for server-side filtering (300ms)
  const debouncedSearchQuery = useDebouncedValue(brandSearchQuery, 300);
  
  // Deal amount dialog state
  const [dealAmountDialogOpen, setDealAmountDialogOpen] = useState(false);
  const [pendingWonDeal, setPendingWonDeal] = useState<{ dealId: string; brandName: string; amount?: number } | null>(null);
  
  // Unlock emails dialog state
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  
  // Brand detail dialog state
  const [selectedBrandForDetail, setSelectedBrandForDetail] = useState<any | null>(null);
  const [brandDetailOpen, setBrandDetailOpen] = useState(false);
  
  // All brands for unlock dialog (fetched separately when needed)
  const [allBrandsForUnlock, setAllBrandsForUnlock] = useState<any[]>([]);
  
  // All brands for email dialog (fetched separately for bulk pitch)
  const [allBrandsForEmailDialog, setAllBrandsForEmailDialog] = useState<any[]>([]);
  
  // Scroll-triggered pagination state
  const [showPagination, setShowPagination] = useState(false);
  
  // Action gating for free users
  const { checkAndGate, showUpgradeModal, blockedAction, setShowUpgradeModal } = useActionGate();
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Unlocked emails hook
  const { 
    unlockedEmails, 
    isUnlocked, 
    isContacted, 
    unlockEmails, 
    loading: unlockedEmailsLoading, 
    refetch: refetchUnlocked,
    checkBatchStatus 
  } = useUnlockedEmails();

  // Server-side brands hook with filtering and pagination
  const {
    brands,
    isLoading: brandsLoading,
    refetch: refetchBrands,
    hasData,
    page,
    setPage,
    hasNextPage,
    hasPrevPage
  } = usePaginatedBrands({
    campaignId: id || '',
    searchQuery: debouncedSearchQuery,
    region: filterRegion !== 'All' ? filterRegion : undefined,
    lockStatus: filterContactStatus !== 'All' 
      ? (filterContactStatus.toLowerCase() as 'locked' | 'unlocked' | 'contacted')
      : 'all',
    limit: 20,
    enabled: !!id && !!campaign
  });
  
  const {
    plan,
    isFreeUser,
    isPaid,
    limits,
    usage,
    remaining,
    canFindContacts,
    canSendEmails,
    canViewContactDetails,
    canGeneratePitch,
    tierContactLimit,
    refetch: refetchSubscription
  } = useSubscription();

  const hasAccess = isPaid || isFreeUser;

  useEffect(() => {
    setLoading(true);
    fetchCampaignData().finally(() => setLoading(false));
  }, [id]);

  // Auto-load leads when campaign loads and no brands exist
  useEffect(() => {
    if (campaign && hasData && brands.length === 0 && !isGeneratingLeads && !loading) {
      findLeads();
    }
  }, [campaign?.id, loading, hasData, brands.length]);

  // Reset pagination visibility when page changes and setup intersection observer
  useEffect(() => {
    setShowPagination(false);
  }, [page]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowPagination(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [brands]);

  const fetchCampaignData = async () => {
    if (!id) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setProfile(profileData);
    }

    const { data: campaignData } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', id)
      .single();

    if (campaignData) {
      setCampaign(campaignData);
      setIncludePortfolioLink(campaignData.include_portfolio_link ?? true);
      setUseExternalPortfolio(campaignData.use_external_portfolio ?? false);
      setExternalPortfolioUrl(campaignData.external_portfolio_url ?? "");
      
      // Fetch actual response count from email_replies
      const { count: replyCount } = await supabase
        .from('email_replies')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', id)
        .in('classification', ['human_reply', 'interested', 'not_interested']);
      
      // Fetch total brand count for stats
      const { count: brandCount } = await supabase
        .from('brands')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', id);
      
      setStats({
        brandsFound: brandCount || campaignData.emails_sent || 0,
        emailsSent: campaignData.emails_sent || 0,
        responses: replyCount || campaignData.responses || 0,
        dealsWon: campaignData.deals_won || 0
      });
    }

    // Fetch deals for each brand
    const { data: dealsData } = await supabase
      .from('deals')
      .select('*')
      .eq('campaign_id', id);
    
    if (dealsData) {
      const dealsMap: Record<string, any> = {};
      dealsData.forEach(deal => {
        if (deal.brand_id) {
          dealsMap[deal.brand_id] = deal;
        }
      });
      setBrandDeals(dealsMap);
    }
  };

  type DealStatus = 'lead' | 'contacted' | 'negotiating' | 'won' | 'lost';

  const handleStatusChange = async (brandId: string, brandName: string, newStatus: DealStatus) => {
    const deal = brandDeals[brandId];
    
    if (newStatus === 'won') {
      // For 'won' status, we need a deal to exist first
      if (!deal) {
        toast.error('Please contact this lead first before marking as won');
        return;
      }
      setPendingWonDeal({ dealId: deal.id, brandName, amount: deal.amount });
      setDealAmountDialogOpen(true);
    } else if (deal) {
      // Deal exists - update it
      try {
        const { error } = await supabase
          .from('deals')
          .update({ status: newStatus, updated_at: new Date().toISOString() })
          .eq('id', deal.id);

        if (error) throw error;
        toast.success('Deal status updated');
        fetchCampaignData();
      } catch (error) {
        console.error('Error updating deal:', error);
        toast.error('Failed to update deal status');
      }
    } else {
      // No deal exists - create one
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          toast.error('You must be logged in');
          return;
        }

        const { error } = await supabase
          .from('deals')
          .insert({
            user_id: user.id,
            brand_id: brandId,
            brand_name: brandName,
            campaign_id: id,
            status: newStatus,
            amount: campaign?.deal_min_value || null,
          });

        if (error) throw error;
        toast.success(`Deal created with status: ${newStatus}`);
        fetchCampaignData();
      } catch (error) {
        console.error('Error creating deal:', error);
        toast.error('Failed to create deal');
      }
    }
  };

  const handleConfirmWonDeal = async (amount: number) => {
    if (!pendingWonDeal) return;

    try {
      const { error } = await supabase
        .from('deals')
        .update({ 
          status: 'won', 
          amount,
          updated_at: new Date().toISOString() 
        })
        .eq('id', pendingWonDeal.dealId);

      if (error) throw error;
      
      toast.success(`Deal won! $${amount.toLocaleString()} added to revenue`);
      setDealAmountDialogOpen(false);
      setPendingWonDeal(null);
      fetchCampaignData();
    } catch (error) {
      console.error('Error updating deal:', error);
      toast.error('Failed to update deal');
    }
  };

  const findLeads = async () => {
    if (!campaign || isGeneratingLeads) return;
    
    setIsGeneratingLeads(true);
    toast.info('Loading leads for this category...');

    try {
      const { data, error } = await supabase.functions.invoke('find-leads', {
        body: { 
          campaignId: id,
          categories: campaign.selected_categories?.length > 0 
            ? campaign.selected_categories 
            : [campaign.category],
          region: 'Global'
        }
      });

      if (error) throw error;
      
      if (data.error && !data.insertedCount) {
        throw new Error(data.error);
      }

      // Handle new response format (insertedCount) and legacy format (brands array)
      const insertedCount = data.insertedCount ?? data.brands?.length ?? 0;
      
      if (insertedCount > 0) {
        await refetchBrands();
        setStats(prev => ({ ...prev, brandsFound: prev.brandsFound + insertedCount }));
        
        if (data.hasPartialFailure) {
          toast.warning(`Loaded ${insertedCount} leads (some batches failed)`);
        }
      } else {
        toast.info('All available leads for this category have already been added.');
      }
      
      refetchSubscription();
    } catch (error: any) {
      console.error('Error finding leads:', error);
      toast.error(error.message || 'Failed to find leads');
    } finally {
      setIsGeneratingLeads(false);
    }
  };
  const handleOpenEmailDialog = async (brand?: any) => {
    // Gate launch campaign for free users
    if (!checkAndGate('launch_campaign')) {
      return;
    }
    
    if (!hasAccess) {
      toast.error('Please complete your subscription setup to send pitch campaigns');
      navigate('/subscription');
      return;
    }
    
    // Single brand send
    if (brand) {
      if (!brand.decision_maker_email || brand.decision_maker_email.trim() === '') {
        toast.error('This brand does not have an email address');
        return;
      }
      setSingleBrandToSend(brand);
      setEmailDialogOpen(true);
      return;
    }
    
    // Bulk pitch - fetch ALL brands with emails for this campaign
    if (id) {
      const { data } = await supabase
        .from('brands')
        .select('*')
        .eq('campaign_id', id)
        .not('decision_maker_email', 'is', null)
        .order('created_at', { ascending: false });
      
      if (data) {
        setAllBrandsForEmailDialog(data);
      }
    }
    
    setSingleBrandToSend(null);
    setEmailDialogOpen(true);
  };

  const handleCloseEmailDialog = (open: boolean) => {
    setEmailDialogOpen(open);
    if (!open) {
      setSingleBrandToSend(null);
      setAllBrandsForEmailDialog([]); // Clear to refetch fresh data next time
    }
  };

  // Check if a specific contact can be viewed based on tier limit or unlock status
  const canViewContact = (index: number, email: string | null | undefined) => {
    if (index < tierContactLimit) return true;
    if (email && isUnlocked(email)) return true;
    return false;
  };

  // Search suggestions - fetch from current brands (for autocomplete within current page)
  const searchSuggestions = useMemo(() => {
    if (!brandSearchQuery.trim() || brandSearchQuery.length < 2) return [];
    const query = brandSearchQuery.toLowerCase();
    return brands
      .filter(brand => 
        brand.name?.toLowerCase().includes(query) ||
        brand.decision_maker_name?.toLowerCase().includes(query)
      )
      .slice(0, 6); // Limit to 6 suggestions
  }, [brands, brandSearchQuery]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current && 
        !suggestionsRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setShowSearchSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = useCallback((brandName: string) => {
    setBrandSearchQuery(brandName);
    setShowSearchSuggestions(false);
    setSelectedSuggestionIndex(-1);
  }, []);

  const handleSearchKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSearchSuggestions || searchSuggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < searchSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : searchSuggestions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedSuggestionIndex >= 0 && selectedSuggestionIndex < searchSuggestions.length) {
          handleSelectSuggestion(searchSuggestions[selectedSuggestionIndex].name);
        }
        break;
      case 'Escape':
        setShowSearchSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  }, [showSearchSuggestions, searchSuggestions, selectedSuggestionIndex, handleSelectSuggestion]);

  // Fetch all brands for unlock dialog when it opens
  const handleOpenUnlockDialog = async () => {
    setUnlockDialogOpen(true);
    
    // Fetch all brands with emails for unlock dialog
    if (allBrandsForUnlock.length === 0 && id) {
      const { data } = await supabase
        .from('brands')
        .select('id, name, decision_maker_email, decision_maker_name')
        .eq('campaign_id', id)
        .not('decision_maker_email', 'is', null)
        .order('created_at', { ascending: false });
      
      if (data) {
        setAllBrandsForUnlock(data);
      }
    }
  };

  // Brands are now filtered server-side via usePaginatedBrands lockStatus param
  const filteredBrands = brands;

  if (!campaign) {
    return <DashboardLayout><div className="flex justify-center items-center h-96">Loading...</div></DashboardLayout>;
  }

  const isLoadingBrands = brandsLoading;

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        
        <Button variant="ghost" onClick={() => navigate('/campaigns')} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Campaigns
        </Button>

        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-bold mb-2">
              {campaign.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-muted-foreground text-sm sm:text-base">
              <span className="px-2 sm:px-3 py-1 rounded-full bg-muted text-xs sm:text-sm">{campaign.status}</span>
              <span>{campaign.category}</span>
              <span>${campaign.deal_min_value?.toLocaleString()} - ${campaign.deal_max_value?.toLocaleString()}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
              <Input
                ref={searchInputRef}
                placeholder="Search brands..."
                value={brandSearchQuery}
                onChange={(e) => {
                  setBrandSearchQuery(e.target.value);
                  setShowSearchSuggestions(true);
                  setSelectedSuggestionIndex(-1);
                }}
                onFocus={() => {
                  setShowSearchSuggestions(true);
                  setSelectedSuggestionIndex(-1);
                }}
                onKeyDown={handleSearchKeyDown}
                className="pl-9"
              />
              {/* Autocomplete suggestions dropdown */}
              {showSearchSuggestions && searchSuggestions.length > 0 && (
                <div 
                  ref={suggestionsRef}
                  className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border rounded-md shadow-lg z-50 overflow-hidden"
                >
                  {searchSuggestions.map((brand, index) => (
                    <button
                      key={brand.id}
                      type="button"
                      className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors ${
                        index === selectedSuggestionIndex 
                          ? 'bg-muted' 
                          : 'hover:bg-muted/50'
                      }`}
                      onClick={() => handleSelectSuggestion(brand.name)}
                      onMouseEnter={() => setSelectedSuggestionIndex(index)}
                    >
                      <span className="font-medium truncate">{brand.name}</span>
                      {brand.decision_maker_name && (
                        <span className="text-muted-foreground text-xs truncate">
                          • {brand.decision_maker_name}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Button
              onClick={() => handleOpenEmailDialog()}
              disabled={loading}
              className="gap-2 bg-gradient-primary relative"
            >
              <Mail className="h-4 w-4" />
              Send Bulk Pitch
            </Button>
          </div>
        </div>

        {/* Usage Stats */}
        {hasAccess && (
          <UsageStats
            unlocksUsed={usage.unlocksUsed}
            unlocksLimit={limits.unlocks}
            aiCreditsUsed={usage.aiCreditsUsed}
            aiCreditsLimit={limits.aiCredits}
          />
        )}

        <div className="flex flex-col gap-3 sm:grid sm:grid-cols-3 sm:gap-4">
          <Card
            className="p-3 sm:p-6 cursor-pointer hover:bg-muted/50 transition-colors"
            onClick={() => navigate(`/conversations?campaign=${id}`)}
          >
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-purple-500/10 shrink-0">
                <Mail className="h-5 w-5 sm:h-6 sm:w-6 text-purple-500" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl sm:text-3xl font-bold">{stats.emailsSent}</div>
                <div className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">Emails Sent</div>
              </div>
            </div>
          </Card>

          <Card 
            className="p-3 sm:p-6 cursor-pointer hover:bg-muted/50 transition-colors"
            onClick={() => navigate(`/conversations?campaign=${id}&status=replied`)}
          >
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-orange-500/10 shrink-0">
                <MessageSquare className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl sm:text-3xl font-bold">{stats.responses}</div>
                <div className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">Responses</div>
              </div>
            </div>
          </Card>

          <Card className="p-3 sm:p-6">
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="p-2 sm:p-3 rounded-xl bg-green-500/10 shrink-0">
                <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 text-green-500" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl sm:text-3xl font-bold">{stats.dealsWon}</div>
                <div className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">Deals Won</div>
              </div>
            </div>
          </Card>
        </div>

        <Tabs defaultValue="brands" className="w-full">
          <TabsList>
            <TabsTrigger value="brands">Brands</TabsTrigger>
            <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
            <TabsTrigger value="emails">Emails</TabsTrigger>
          </TabsList>

          <TabsContent value="brands" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">Target Brands</h2>
              <p className="text-xs text-muted-foreground">
                Brands you're pitching in this campaign
              </p>
              {brands.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mt-2">
                  <Button 
                    size="sm" 
                    className="w-full sm:w-auto gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
                    onClick={handleOpenUnlockDialog}
                    disabled={unlockedEmailsLoading}
                  >
                    {unlockedEmailsLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LockOpen className="h-4 w-4" />
                    )}
                    {unlockedEmailsLoading ? 'Loading...' : 'Unlock Emails'}
                  </Button>
                </div>
              )}
            </div>
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:overflow-visible sm:flex-wrap w-full sm:w-auto scrollbar-hide">
                <Select value={filterContactStatus} onValueChange={(v) => setFilterContactStatus(v)}>
                  <SelectTrigger className="min-w-[150px] sm:w-[180px] gap-2 shrink-0">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <SelectValue placeholder="Contact status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Contacts</SelectItem>
                    <SelectItem value="Contacted">✅ Previously Contacted</SelectItem>
                    <SelectItem value="Unlocked">🔓 Unlocked</SelectItem>
                    <SelectItem value="Locked">🔒 Locked</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterRegion} onValueChange={(v) => setFilterRegion(v)}>
                  <SelectTrigger className="min-w-[150px] sm:w-[180px] gap-2 shrink-0">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <SelectValue placeholder="Filter by region" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Regions</SelectItem>
                    {regionOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" className="shrink-0 gap-2" onClick={() => setAddBrandOpen(true)}>
                  <span className="text-xl">+</span>
                  Add Brand
                </Button>
              </div>
            </div>

            {/* Loading state with skeletons */}
            {isLoadingBrands && !hasData && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground text-center mb-4">
                  Loading brands...
                </p>
                {Array.from({ length: 6 }).map((_, i) => (
                  <BrandCardSkeleton key={i} />
                ))}
              </div>
            )}

            {/* Brand cards in fixed-height scrollable container */}
            {(!isLoadingBrands || hasData) && filteredBrands.length > 0 && (
              <>
                <ScrollArea className="h-[calc(100vh-280px)] sm:h-[calc(100vh-320px)] md:h-[1440px] pr-4 pb-20 md:pb-4">
                  <div className="space-y-3">
                    {filteredBrands.map((brand, index) => {
                      const canView = canViewContact(index, brand.decision_maker_email);
                      const emailContacted = brand.decision_maker_email ? isContacted(brand.decision_maker_email) : false;
                      const emailUnlocked = brand.decision_maker_email ? isUnlocked(brand.decision_maker_email) : false;
                      const emailLocked = brand.decision_maker_email && !emailUnlocked;
                      
                      return (
                        <BrandCard
                          key={brand.id}
                          brand={brand}
                          canView={canView}
                          emailContacted={emailContacted}
                          emailUnlocked={emailUnlocked}
                          emailLocked={!!emailLocked}
                          dealStatus={brandDeals[brand.id]?.status || 'lead'}
                          statusOptions={statusOptions}
                          hasAccess={hasAccess}
                          canSendEmails={canSendEmails}
                          tierContactLimit={tierContactLimit}
                          onStatusChange={(brandId, brandName, status) => handleStatusChange(brandId, brandName, status as DealStatus)}
                          onSendPitch={handleOpenEmailDialog}
                          onUnlockEmail={async (email, brandName) => {
                            return await unlockEmails([{ email, brandName }]);
                          }}
                          refetchUnlocked={refetchUnlocked}
                          onBrandUpdated={refetchBrands}
                          onBrandClick={(brand) => {
                            setSelectedBrandForDetail(brand);
                            setBrandDetailOpen(true);
                          }}
                        />
                      );
                    })}
                    {/* Sentinel element to detect scroll to bottom */}
                    <div ref={sentinelRef} className="h-1" />
                  </div>
                </ScrollArea>
                
                {/* Pagination controls - only show when scrolled to bottom */}
                {(hasPrevPage || hasNextPage) && showPagination && (
                  <>
                    {/* Mobile: Compact single-line pagination */}
                    <div className="flex items-center justify-center gap-3 mt-3 sm:hidden">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8" 
                        disabled={!hasPrevPage}
                        onClick={() => hasPrevPage && setPage(page - 1)}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-sm text-muted-foreground min-w-[60px] text-center">
                        Page {page}
                      </span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8" 
                        disabled={!hasNextPage}
                        onClick={() => hasNextPage && setPage(page + 1)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    {/* Desktop: Full pagination */}
                    <Pagination className="mt-4 hidden sm:flex">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious 
                            onClick={() => hasPrevPage && setPage(page - 1)}
                            className={!hasPrevPage ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                        <PaginationItem>
                          <span className="px-4 py-2 text-sm text-muted-foreground">
                            Page {page}
                          </span>
                        </PaginationItem>
                        <PaginationItem>
                          <PaginationNext 
                            onClick={() => hasNextPage && setPage(page + 1)}
                            className={!hasNextPage ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  </>
                )}
              </>
            )}

            {/* Empty state for filtered results */}
            {filteredBrands.length === 0 && hasData && !isLoadingBrands && brands.length > 0 && (
              <Card className="p-12 text-center">
                <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No brands match your filters</h3>
                <p className="text-muted-foreground">Try adjusting your filter settings</p>
              </Card>
            )}

            {/* Empty state for no brands */}
            {brands.length === 0 && !isGeneratingLeads && hasData && !isLoadingBrands && (
              <Card className="p-12 text-center">
                <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No brands found</h3>
                <p className="text-muted-foreground mb-4">
                  No leads available for this category
                </p>
              </Card>
            )}
            
            {/* Loading state for generating leads */}
            {brands.length === 0 && isGeneratingLeads && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground text-center mb-4">
                  Loading leads for your niche...
                </p>
                {Array.from({ length: 6 }).map((_, i) => (
                  <BrandCardSkeleton key={i} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="portfolio">
            <CampaignPortfolioTab
              campaignId={id!}
              includePortfolioLink={includePortfolioLink}
              useExternalPortfolio={useExternalPortfolio}
              externalPortfolioUrl={externalPortfolioUrl}
              onToggleChange={setIncludePortfolioLink}
              onExternalToggleChange={setUseExternalPortfolio}
              onExternalUrlChange={setExternalPortfolioUrl}
            />
          </TabsContent>

          <TabsContent value="emails" className="pb-20 md:pb-4">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Email Analytics</h2>
                <p className="text-muted-foreground">Track open rates and responses for your email sequences</p>
              </div>
              <EmailSequenceAnalytics campaignId={id!} refreshTrigger={analyticsRefreshKey} />
              
              <div className="pt-6 border-t">
                <div className="mb-4">
                  <h2 className="text-2xl font-bold">Conversations</h2>
                  <p className="text-muted-foreground">Email threads for this campaign</p>
                </div>
                <CampaignConversations campaignId={id!} onReplyMarked={() => {
                  fetchCampaignData();
                  setAnalyticsRefreshKey(prev => prev + 1);
                }} />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <AddBrandDialog
          open={addBrandOpen}
          onOpenChange={setAddBrandOpen}
          campaignId={id!}
          category={campaign.category}
          onSuccess={() => {
            refetchUnlocked();
            refetchBrands();
            fetchCampaignData();
          }}
        />

        <EmailCampaignDialog
          open={emailDialogOpen}
          onOpenChange={handleCloseEmailDialog}
          campaign={campaign}
          brands={singleBrandToSend ? [singleBrandToSend] : (allBrandsForEmailDialog.length > 0 ? allBrandsForEmailDialog : brands)}
          profile={profile}
          onSuccess={() => {
            fetchCampaignData();
            refetchSubscription();
          }}
        />

        <DealAmountDialog
          open={dealAmountDialogOpen}
          onOpenChange={setDealAmountDialogOpen}
          brandName={pendingWonDeal?.brandName || ''}
          currentAmount={pendingWonDeal?.amount}
          onConfirm={handleConfirmWonDeal}
        />

        <UnlockEmailsDialog
          open={unlockDialogOpen}
          onOpenChange={setUnlockDialogOpen}
          brands={allBrandsForUnlock.length > 0 ? allBrandsForUnlock : brands}
          onSuccess={() => {
            refetchUnlocked();
            refetchBrands();
            fetchCampaignData();
            // Switch to 'Unlocked' filter so user sees their newly unlocked brands
            setFilterContactStatus('Unlocked');
          }}
          isUnlocked={isUnlocked}
          isContacted={isContacted}
          unlockEmails={unlockEmails}
          refetchUnlocked={refetchUnlocked}
        />

        <BrandDetailDialog
          brand={selectedBrandForDetail}
          open={brandDetailOpen}
          onOpenChange={(open) => {
            setBrandDetailOpen(open);
            if (!open) setSelectedBrandForDetail(null);
          }}
          isUnlocked={selectedBrandForDetail?.decision_maker_email ? isUnlocked(selectedBrandForDetail.decision_maker_email) : false}
          isContacted={selectedBrandForDetail?.decision_maker_email ? isContacted(selectedBrandForDetail.decision_maker_email) : false}
          onUnlock={async (email, brandName) => {
            const result = await unlockEmails([{ email, brandName }]);
            if (result && typeof result === 'object' && result.success) {
              refetchUnlocked();
              refetchBrands();
              return { success: true };
            }
            return { success: false, message: typeof result === 'object' ? result.message : 'Failed to unlock' };
          }}
          onSendPitch={(brand, decisionMakerId) => {
            // Close detail dialog and open email dialog immediately
            setBrandDetailOpen(false);
            setSingleBrandToSend({
              ...brand,
              _targetDecisionMakerId: decisionMakerId
            });
            setEmailDialogOpen(true);
          }}
          refetchUnlocked={refetchUnlocked}
        />
        
        {/* Upgrade Modal for free users */}
        <UpgradeModal
          open={showUpgradeModal}
          onOpenChange={setShowUpgradeModal}
          trigger={blockedAction || 'launch_campaign'}
        />
      </div>
    </DashboardLayout>
  );
};

export default CampaignDetail;
