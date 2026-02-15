import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import BrandDirectoryCard from "@/components/brands/BrandDirectoryCard";
import BrandDetailDialog from "@/components/campaign/BrandDetailDialog";
import DirectPitchDialog from "@/components/brands/DirectPitchDialog";
import { GmailConnectionPrompt } from "@/components/GmailConnectionPrompt";
import { AddToListDialog } from "@/components/brands/AddToListDialog";
import { useBrandsDirectory, DirectoryBrand } from "@/hooks/useBrandsDirectory";
import { useUnlockedEmails } from "@/hooks/useUnlockedEmails";
 import { useBrandLists } from "@/hooks/useBrandLists";
import { useGmailConnection } from "@/hooks/useGmailConnection";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Building2, Loader2, FolderOpen, Plus } from "lucide-react";
import { RequestBrandDialog } from "@/components/brands/RequestBrandDialog";
import { toast } from "sonner";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { supabase } from "@/integrations/supabase/client";
import { markChecklistComplete } from "@/components/onboarding/OnboardingChecklist";

const BrandCardSkeleton = () => (
  <div className="bg-card border border-border rounded-xl p-6 flex flex-col items-center">
    <Skeleton className="w-16 h-16 rounded-full mb-4" />
    <Skeleton className="h-5 w-24 mb-2" />
    <Skeleton className="h-3 w-32 mb-3" />
    <div className="flex gap-1 mb-3">
      <Skeleton className="w-8 h-8 rounded-full" />
      <Skeleton className="w-8 h-8 rounded-full" />
      <Skeleton className="w-8 h-8 rounded-full" />
    </div>
    <Skeleton className="h-5 w-16 rounded-full mb-3" />
    <Skeleton className="h-8 w-full" />
  </div>
);

const Brands = () => {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  // Use "all" as sentinel value instead of empty string to fix Radix SelectItem error
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [selectedBrand, setSelectedBrand] = useState<DirectoryBrand | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  
  // Direct pitch dialog state
  const [directPitchOpen, setDirectPitchOpen] = useState(false);
  const [pitchTarget, setPitchTarget] = useState<{
    brandId: string;
    brandName: string;
    email: string;
    name?: string | null;
    title?: string | null;
    category?: string | null;
  } | null>(null);
  
  // Gmail connection prompt
  const [gmailPromptOpen, setGmailPromptOpen] = useState(false);
  const { isConnected: isGmailConnected, loading: isGmailLoading } = useGmailConnection();
  
  // Request brand dialog
  const [requestBrandOpen, setRequestBrandOpen] = useState(false);
  
  // Dynamic filter options from database
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [availableRegions, setAvailableRegions] = useState<string[]>([]);
  const [filtersLoading, setFiltersLoading] = useState(true);

  // Lists state
  const [addToListDialogOpen, setAddToListDialogOpen] = useState(false);
  const [addToListBrand, setAddToListBrand] = useState<{ id: string; name: string } | null>(null);

  // Infinite scroll sentinel ref
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Fetch available filter options from database on mount
  // Uses pagination to get all unique values (Supabase limits to 1000 rows per query)
  useEffect(() => {
    const fetchAllUnique = async (field: 'category' | 'region'): Promise<string[]> => {
      const allValues: string[] = [];
      const batchSize = 1000;
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("lead_pool")
          .select(field)
          .not(field, "is", null)
          .range(offset, offset + batchSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allValues.push(...data.map(r => r[field]).filter((v): v is string => Boolean(v && v.trim())));
          offset += batchSize;
          hasMore = data.length === batchSize;
        } else {
          hasMore = false;
        }
      }

      return [...new Set(allValues)].sort();
    };

    const fetchFilterOptions = async () => {
      try {
        const [categories, regions] = await Promise.all([
          fetchAllUnique('category'),
          fetchAllUnique('region'),
        ]);
        
        setAvailableCategories(categories);
        setAvailableRegions(regions);
      } catch (err) {
        console.error("Failed to fetch filter options:", err);
      } finally {
        setFiltersLoading(false);
      }
    };
    
    fetchFilterOptions();
  }, []);

  // Mark browse_brands checklist item as complete on mount
  useEffect(() => {
    markChecklistComplete('browse_brands');
  }, []);

  // Debounce search input
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const {
    brands,
    isLoading,
    error,
    hasMore,
    loadMore,
    refetch,
    totalCount,
  } = useBrandsDirectory({
    searchQuery: debouncedSearch,
    // Convert "all" sentinel back to empty string for hook
    category: categoryFilter === "all" ? "" : categoryFilter,
    region: regionFilter === "all" ? "" : regionFilter,
    limit: 20,
    enabled: true,
  });

  const {
    isUnlocked,
    isContacted,
    unlockEmails,
    refetch: refetchUnlocked,
  } = useUnlockedEmails();

  const {
    lists,
    isLoading: listsLoading,
    createList,
    addToList,
    removeFromList,
    isInList,
  } = useBrandLists();

  // Check if brand is in Favorites list
  const favoritesList = useMemo(() => lists.find(l => l.is_default), [lists]);
  const isFavorite = useCallback((brandId: string) => {
    return favoritesList ? isInList(favoritesList.id, brandId) : false;
  }, [favoritesList, isInList]);

  // Infinite scroll with IntersectionObserver
  useEffect(() => {
    if (!loadMoreRef.current || !hasMore || isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading) {
          loadMore();
        }
      },
      { rootMargin: "200px" } // Trigger 200px before reaching the bottom
    );

    observer.observe(loadMoreRef.current);

    return () => observer.disconnect();
  }, [hasMore, isLoading, loadMore]);

  const displayedBrands = brands;

  const handleBrandClick = useCallback((brand: DirectoryBrand) => {
    setSelectedBrand(brand);
    setDetailDialogOpen(true);
  }, []);

  const handleUnlockEmail = useCallback(async (email: string, brandName: string) => {
    const result = await unlockEmails([{ email, brandName }]);
    return result;
  }, [unlockEmails]);

  const handleSendPitch = useCallback((brand: DirectoryBrand | { id: string; name: string; decisionMakers?: Array<{ id: string; email: string | null; name: string | null; title: string | null }>; decision_maker_email?: string | null; decision_maker_name?: string | null; decision_maker_title?: string | null }, decisionMakerId?: string) => {
    // Check Gmail connection first
    if (!isGmailConnected && !isGmailLoading) {
      setGmailPromptOpen(true);
      return;
    }

    // Find the decision maker to email
    let targetEmail: string | null = null;
    let targetName: string | null = null;
    let targetTitle: string | null = null;

    if (decisionMakerId && 'decisionMakers' in brand && brand.decisionMakers) {
      const dm = brand.decisionMakers.find(d => d.id === decisionMakerId);
      if (dm) {
        targetEmail = dm.email;
        targetName = dm.name;
        targetTitle = dm.title;
      }
    }
    
    // Fallback to first available email
    if (!targetEmail) {
      if ('decisionMakers' in brand && brand.decisionMakers?.length) {
        const firstWithEmail = brand.decisionMakers.find(dm => dm.email);
        if (firstWithEmail) {
          targetEmail = firstWithEmail.email;
          targetName = firstWithEmail.name;
          targetTitle = firstWithEmail.title;
        }
      }
      if (!targetEmail && brand.decision_maker_email) {
        targetEmail = brand.decision_maker_email;
        targetName = brand.decision_maker_name || null;
        targetTitle = brand.decision_maker_title || null;
      }
    }

    if (!targetEmail) {
      toast.error("No email address available for this brand");
      return;
    }

    // Check if email is unlocked
    if (!isUnlocked(targetEmail)) {
      toast.error("Please unlock this email first");
      return;
    }

    // Open direct pitch dialog
    setPitchTarget({
      brandId: brand.id,
      brandName: brand.name,
      email: targetEmail,
      name: targetName,
      title: targetTitle,
      category: 'category' in brand ? brand.category : null,
    });
    setDirectPitchOpen(true);
    setDetailDialogOpen(false);
  }, [isGmailConnected, isGmailLoading, isUnlocked]);

  // Handle add to list click on brand card
  const handleAddToListClick = useCallback((brandId: string) => {
    const brand = brands.find(b => b.id === brandId);
    if (brand) {
      setAddToListBrand({ id: brand.id, name: brand.name });
      setAddToListDialogOpen(true);
    }
  }, [brands]);

  // Handle add/remove from list in dialog
  const handleAddToList = useCallback(async (listId: string): Promise<boolean> => {
    if (!addToListBrand) return false;
    const success = await addToList(listId, addToListBrand.id);
    if (success) {
      const listName = lists.find(l => l.id === listId)?.name;
      toast.success(`Added to "${listName}"`);
    }
    return success;
  }, [addToListBrand, addToList, lists]);

  const handleRemoveFromListDialog = useCallback(async (listId: string): Promise<boolean> => {
    if (!addToListBrand) return false;
    const success = await removeFromList(listId, addToListBrand.id);
    if (success) {
      const listName = lists.find(l => l.id === listId)?.name;
      toast.success(`Removed from "${listName}"`);
    }
    return success;
  }, [addToListBrand, removeFromList, lists]);

  // Transform DirectoryBrand to match BrandDetailDialog's expected Brand interface
  const selectedBrandForDialog = useMemo(() => {
    if (!selectedBrand) return null;
    // Use first decision maker for primary display
    const primaryDM = selectedBrand.decisionMakers?.[0];
    return {
      id: selectedBrand.id,
      name: selectedBrand.name,
      logo_url: selectedBrand.logo_url,
      website: selectedBrand.website,
      decision_maker_name: primaryDM?.name || selectedBrand.decision_maker_name,
      decision_maker_title: primaryDM?.title || selectedBrand.decision_maker_title,
      decision_maker_email: primaryDM?.email || selectedBrand.decision_maker_email,
      region: selectedBrand.region,
      campaign_id: "", // No campaign context
      category: selectedBrand.category || undefined,
      // Pass all decision makers for the dialog to display
      decisionMakers: selectedBrand.decisionMakers,
    };
  }, [selectedBrand]);

  // Check if ANY decision maker email is unlocked/contacted
  const isSelectedUnlocked = useMemo(() => {
    if (!selectedBrand) return false;
    // Check all decision makers
    if (selectedBrand.decisionMakers?.length) {
      return selectedBrand.decisionMakers.some(dm => dm.email && isUnlocked(dm.email));
    }
    // Fallback to single decision maker
    return selectedBrand.decision_maker_email 
      ? isUnlocked(selectedBrand.decision_maker_email) 
      : false;
  }, [selectedBrand, isUnlocked]);

  const isSelectedContacted = useMemo(() => {
    if (!selectedBrand) return false;
    // Check all decision makers
    if (selectedBrand.decisionMakers?.length) {
      return selectedBrand.decisionMakers.some(dm => dm.email && isContacted(dm.email));
    }
    // Fallback to single decision maker
    return selectedBrand.decision_maker_email 
      ? isContacted(selectedBrand.decision_maker_email) 
      : false;
  }, [selectedBrand, isContacted]);

  const handleClearFilters = useCallback(() => {
    setSearchInput("");
    setCategoryFilter("all");
    setRegionFilter("all");
  }, []);

  const hasActiveFilters = searchInput || categoryFilter !== "all" || regionFilter !== "all";

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-7 w-7 text-primary" />
              Brand Directory
            </h1>
            <p className="text-muted-foreground mt-1">
              Browse and discover brands
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
               onClick={() => navigate("/brands/lists")}
              className="gap-2"
            >
              <FolderOpen className="h-4 w-4" />
              Lists
              {lists.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                  {lists.length}
                </Badge>
              )}
            </Button>
            <Button
              size="sm"
              onClick={() => setRequestBrandOpen(true)}
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              Request Brand
            </Button>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search brands by name or website..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter} disabled={filtersLoading}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent className="bg-popover border border-border z-50">
              <SelectItem value="all">All Categories</SelectItem>
              {availableCategories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={regionFilter} onValueChange={setRegionFilter} disabled={filtersLoading}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="All Regions" />
            </SelectTrigger>
            <SelectContent className="bg-popover border border-border z-50">
              <SelectItem value="all">All Regions</SelectItem>
              {availableRegions.map((reg) => (
                <SelectItem key={reg} value={reg}>
                  {reg}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {/* Error State */}
        {error && (
          <div className="text-center py-12">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" className="mt-4" onClick={refetch}>
              Try Again
            </Button>
          </div>
        )}

        {/* Brands Grid */}
        {!error && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
              {displayedBrands.map((brand) => (
                <BrandDirectoryCard
                  key={brand.id}
                  brand={brand}
                  onClick={() => handleBrandClick(brand)}
                  isFavorite={isFavorite(brand.id)}
                  onAddToList={handleAddToListClick}
                />
              ))}

              {/* Loading Skeletons */}
              {isLoading &&
                Array.from({ length: displayedBrands.length === 0 ? 8 : 4 }).map((_, i) => (
                  <BrandCardSkeleton key={`skeleton-${i}`} />
                ))}
            </div>

            {/* Empty State */}
            {!isLoading && displayedBrands.length === 0 && (
              <div className="text-center py-16">
                <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  No brands found
                </h3>
                <p className="text-muted-foreground mb-4">
                  {hasActiveFilters
                    ? "Try adjusting your search or filters"
                    : "No brands in the directory yet"}
                </p>
                {hasActiveFilters && (
                  <Button variant="outline" onClick={handleClearFilters}>
                    Clear filters
                  </Button>
                )}
              </div>
            )}

            {/* Infinite Scroll Sentinel & Loading Indicator */}
            {displayedBrands.length > 0 && (
              <div 
                ref={loadMoreRef} 
                className="flex justify-center mt-8 min-h-[60px]"
              >
                {isLoading && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <span className="text-sm">Loading more brands...</span>
                  </div>
                )}
          {!hasMore && !isLoading && (
            <p className="text-sm text-muted-foreground">
              You've reached the end
            </p>
          )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Brand Detail Dialog */}
      <BrandDetailDialog
        open={detailDialogOpen}
        onOpenChange={setDetailDialogOpen}
        brand={selectedBrandForDialog}
        isUnlocked={isSelectedUnlocked}
        isContacted={isSelectedContacted}
        onUnlock={handleUnlockEmail}
        onSendPitch={handleSendPitch}
        refetchUnlocked={refetchUnlocked}
        checkIsUnlocked={isUnlocked}
        checkIsContacted={isContacted}
      />

      {/* Direct Pitch Dialog */}
      {pitchTarget && (
        <DirectPitchDialog
          open={directPitchOpen}
          onOpenChange={setDirectPitchOpen}
          brandId={pitchTarget.brandId}
          brandName={pitchTarget.brandName}
          recipientEmail={pitchTarget.email}
          recipientName={pitchTarget.name}
          recipientTitle={pitchTarget.title}
          brandCategory={pitchTarget.category}
          onSuccess={() => {
            refetchUnlocked();
            setPitchTarget(null);
          }}
        />
      )}

      {/* Gmail Connection Prompt */}
      <GmailConnectionPrompt
        open={gmailPromptOpen}
        onOpenChange={setGmailPromptOpen}
      />

      {/* Request Brand Dialog */}
      <RequestBrandDialog
        open={requestBrandOpen}
        onOpenChange={setRequestBrandOpen}
      />

      {/* Add to List Dialog */}
      <AddToListDialog
        open={addToListDialogOpen}
        onOpenChange={setAddToListDialogOpen}
        brandId={addToListBrand?.id || ""}
        brandName={addToListBrand?.name || ""}
        lists={lists}
        isInList={isInList}
        onAddToList={handleAddToList}
        onRemoveFromList={handleRemoveFromListDialog}
        onCreateList={createList}
        isLoading={listsLoading}
      />
    </DashboardLayout>
  );
};

export default Brands;
