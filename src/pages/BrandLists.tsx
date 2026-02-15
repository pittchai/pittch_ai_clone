 import { useState, useEffect, useCallback, useMemo } from "react";
 import { useNavigate, useSearchParams } from "react-router-dom";
 import DashboardLayout from "@/components/DashboardLayout";
 import BrandDirectoryCard from "@/components/brands/BrandDirectoryCard";
 import BrandDetailDialog from "@/components/campaign/BrandDetailDialog";
 import DirectPitchDialog from "@/components/brands/DirectPitchDialog";
 import { GmailConnectionPrompt } from "@/components/GmailConnectionPrompt";
 import { CreateCampaignFromListDialog } from "@/components/brands/CreateCampaignFromListDialog";
 import { useBrandLists, BrandList } from "@/hooks/useBrandLists";
 import { useUnlockedEmails } from "@/hooks/useUnlockedEmails";
 import { useGmailConnection } from "@/hooks/useGmailConnection";
 import { DirectoryBrand } from "@/hooks/useBrandsDirectory";
 import { supabase } from "@/integrations/supabase/client";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Badge } from "@/components/ui/badge";
 import { Skeleton } from "@/components/ui/skeleton";
 import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
 import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import {
   AlertDialog,
   AlertDialogAction,
   AlertDialogCancel,
   AlertDialogContent,
   AlertDialogDescription,
   AlertDialogFooter,
   AlertDialogHeader,
   AlertDialogTitle,
 } from "@/components/ui/alert-dialog";
 import {
   ArrowLeft,
   Heart,
   FolderOpen,
   Plus,
   Loader2,
   Megaphone,
   Trash2,
   X,
 } from "lucide-react";
 import { toast } from "sonner";
 import { cn } from "@/lib/utils";
 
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
 
 const BrandLists = () => {
   const navigate = useNavigate();
   const [searchParams, setSearchParams] = useSearchParams();
 
   // Lists state
   const {
     lists,
     isLoading: listsLoading,
     createList,
     deleteList,
     removeFromList,
     refetch: refetchLists,
   } = useBrandLists();
 
   // Active tab from URL or default to first list
   const activeListId = searchParams.get("list");
   const activeList = useMemo(() => {
     if (!lists.length) return null;
     if (activeListId) {
       return lists.find((l) => l.id === activeListId) || lists[0];
     }
     // Default to Favorites (is_default) or first list
     return lists.find((l) => l.is_default) || lists[0];
   }, [lists, activeListId]);
 
   // Brands for current list
   const [brandsCache, setBrandsCache] = useState<Map<string, DirectoryBrand[]>>(new Map());
   const [loadingListId, setLoadingListId] = useState<string | null>(null);
   const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
 
   // Create list state
   const [newListName, setNewListName] = useState("");
   const [isCreating, setIsCreating] = useState(false);
 
   // Delete list state
   const [deleteListId, setDeleteListId] = useState<string | null>(null);
   const [isDeleting, setIsDeleting] = useState(false);
 
   // Brand detail state
   const [selectedBrand, setSelectedBrand] = useState<DirectoryBrand | null>(null);
   const [detailDialogOpen, setDetailDialogOpen] = useState(false);
 
   // Direct pitch state
   const [directPitchOpen, setDirectPitchOpen] = useState(false);
   const [pitchTarget, setPitchTarget] = useState<{
     brandId: string;
     brandName: string;
     email: string;
     name?: string | null;
     title?: string | null;
     category?: string | null;
   } | null>(null);
 
   // Gmail prompt
   const [gmailPromptOpen, setGmailPromptOpen] = useState(false);
   const { isConnected: isGmailConnected, loading: isGmailLoading } = useGmailConnection();
 
   // Campaign creation
   const [createCampaignDialogOpen, setCreateCampaignDialogOpen] = useState(false);
   const [listBrandIds, setListBrandIds] = useState<string[]>([]);
 
   // Unlocked emails
   const {
     isUnlocked,
     isContacted,
     unlockEmails,
     refetch: refetchUnlocked,
   } = useUnlockedEmails();
 
   // Fetch brands for active list
   useEffect(() => {
     const fetchBrands = async () => {
       if (!activeList) return;
 
       // Check cache
       if (brandsCache.has(activeList.id)) return;
 
       setLoadingListId(activeList.id);
       try {
         // Get lead IDs in this list
         const { data: items, error: itemsError } = await supabase
           .from("brand_list_items")
           .select("lead_id")
           .eq("list_id", activeList.id);
 
         if (itemsError) throw itemsError;
 
         const leadIds = (items || []).map((i) => i.lead_id);
 
         if (leadIds.length === 0) {
           setBrandsCache((prev) => new Map(prev).set(activeList.id, []));
           return;
         }
 
         // Fetch brand details
         const { data: brandsData, error: brandsError } = await supabase
           .from("lead_pool")
           .select(`
             id,
             name,
             website,
             logo_url,
             category,
             region,
             decision_maker_name,
             decision_maker_email,
             decision_maker_title
           `)
           .in("id", leadIds);
 
         if (brandsError) throw brandsError;
 
         // Fetch enrichments
         const { data: enrichments } = await supabase
           .from("lead_enrichments")
           .select("*")
           .in("lead_id", leadIds);
 
         const enrichmentMap = new Map((enrichments || []).map((e) => [e.lead_id, e]));
 
         // Fetch decision makers
         const { data: decisionMakers } = await supabase
           .from("brand_decision_makers")
           .select("*")
           .in("brand_id", leadIds);
 
         const dmMap = new Map<string, typeof decisionMakers>();
         (decisionMakers || []).forEach((dm) => {
           if (!dmMap.has(dm.brand_id)) {
             dmMap.set(dm.brand_id, []);
           }
           dmMap.get(dm.brand_id)!.push(dm);
         });
 
         // Map to DirectoryBrand format
         const mappedBrands: DirectoryBrand[] = (brandsData || []).map((b) => {
           const enrichment = enrichmentMap.get(b.id);
           const dms = dmMap.get(b.id) || [];
 
           return {
             ...b,
             description: enrichment?.description || null,
             social_instagram: enrichment?.social_instagram || null,
             social_tiktok: enrichment?.social_tiktok || null,
             social_twitter: enrichment?.social_twitter || null,
             social_linkedin: enrichment?.social_linkedin || null,
             social_facebook: enrichment?.social_facebook || null,
             social_youtube: enrichment?.social_youtube || null,
             decisionMakers: dms.map((dm) => ({
               id: dm.id,
               name: dm.name,
               email: dm.email,
               title: dm.title,
               linkedin_url: dm.linkedin_url,
               is_primary: dm.is_primary,
             })),
           };
         });
 
         setBrandsCache((prev) => new Map(prev).set(activeList.id, mappedBrands));
       } catch (err) {
         console.error("Error fetching list brands:", err);
       } finally {
         setLoadingListId(null);
       }
     };
 
     fetchBrands();
   }, [activeList, brandsCache]);
 
   const currentBrands = activeList ? brandsCache.get(activeList.id) || [] : [];
   const isLoadingBrands = loadingListId === activeList?.id;
 
   // Handle tab change
   const handleTabChange = (listId: string) => {
     setSearchParams({ list: listId });
   };
 
   // Create list
   const handleCreateList = async () => {
     if (!newListName.trim() || isCreating) return;
 
     setIsCreating(true);
     try {
       const newList = await createList(newListName.trim());
       if (newList) {
         setNewListName("");
         toast.success(`Created "${newList.name}"`);
         setSearchParams({ list: newList.id });
       }
     } finally {
       setIsCreating(false);
     }
   };
 
   const handleKeyDown = (e: React.KeyboardEvent) => {
     if (e.key === "Enter" && newListName.trim()) {
       e.preventDefault();
       handleCreateList();
     }
   };
 
   // Delete list
   const handleDeleteList = async () => {
     if (!deleteListId || isDeleting) return;
 
     const listName = lists.find((l) => l.id === deleteListId)?.name;
     setIsDeleting(true);
     try {
       const success = await deleteList(deleteListId);
       if (success) {
         toast.success(`Deleted "${listName}"`);
         // Navigate to first remaining list
         const remaining = lists.filter((l) => l.id !== deleteListId);
         if (remaining.length) {
           setSearchParams({ list: remaining[0].id });
         } else {
           setSearchParams({});
         }
       }
     } finally {
       setIsDeleting(false);
       setDeleteListId(null);
     }
   };
 
   // Remove brand from current list
   const handleRemoveBrand = async (brandId: string) => {
     if (!activeList || removingIds.has(brandId)) return;
 
     setRemovingIds((prev) => new Set(prev).add(brandId));
     try {
       const success = await removeFromList(activeList.id, brandId);
       if (success) {
         setBrandsCache((prev) => {
           const next = new Map(prev);
           const current = next.get(activeList.id) || [];
           next.set(activeList.id, current.filter((b) => b.id !== brandId));
           return next;
         });
       }
     } finally {
       setRemovingIds((prev) => {
         const next = new Set(prev);
         next.delete(brandId);
         return next;
       });
     }
   };
 
   // Create campaign from list
   const handleCreateCampaign = async () => {
     if (!activeList) return;
     const brands = brandsCache.get(activeList.id) || [];
     setListBrandIds(brands.map((b) => b.id));
     setCreateCampaignDialogOpen(true);
   };
 
   // Brand click
   const handleBrandClick = useCallback((brand: DirectoryBrand) => {
     setSelectedBrand(brand);
     setDetailDialogOpen(true);
   }, []);
 
   // Unlock email
   const handleUnlockEmail = useCallback(
     async (email: string, brandName: string) => {
       const result = await unlockEmails([{ email, brandName }]);
       return result;
     },
     [unlockEmails]
   );
 
   // Send pitch
   const handleSendPitch = useCallback(
     (
       brand: DirectoryBrand | {
         id: string;
         name: string;
         decisionMakers?: Array<{
           id: string;
           email: string | null;
           name: string | null;
           title: string | null;
         }>;
         decision_maker_email?: string | null;
         decision_maker_name?: string | null;
         decision_maker_title?: string | null;
       },
       decisionMakerId?: string
     ) => {
       if (!isGmailConnected && !isGmailLoading) {
         setGmailPromptOpen(true);
         return;
       }
 
       let targetEmail: string | null = null;
       let targetName: string | null = null;
       let targetTitle: string | null = null;
 
       if (decisionMakerId && "decisionMakers" in brand && brand.decisionMakers) {
         const dm = brand.decisionMakers.find((d) => d.id === decisionMakerId);
         if (dm) {
           targetEmail = dm.email;
           targetName = dm.name;
           targetTitle = dm.title;
         }
       }
 
       if (!targetEmail) {
         if ("decisionMakers" in brand && brand.decisionMakers?.length) {
           const firstWithEmail = brand.decisionMakers.find((dm) => dm.email);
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
 
       if (!isUnlocked(targetEmail)) {
         toast.error("Please unlock this email first");
         return;
       }
 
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
     },
     [isGmailConnected, isGmailLoading, isUnlocked]
   );
 
   // Transform selected brand for dialog
   const selectedBrandForDialog = useMemo(() => {
     if (!selectedBrand) return null;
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
       campaign_id: "",
       category: selectedBrand.category || undefined,
       decisionMakers: selectedBrand.decisionMakers,
     };
   }, [selectedBrand]);
 
   const isSelectedUnlocked = useMemo(() => {
     if (!selectedBrand) return false;
     if (selectedBrand.decisionMakers?.length) {
       return selectedBrand.decisionMakers.some((dm) => dm.email && isUnlocked(dm.email));
     }
     return selectedBrand.decision_maker_email
       ? isUnlocked(selectedBrand.decision_maker_email)
       : false;
   }, [selectedBrand, isUnlocked]);
 
   const isSelectedContacted = useMemo(() => {
     if (!selectedBrand) return false;
     if (selectedBrand.decisionMakers?.length) {
       return selectedBrand.decisionMakers.some((dm) => dm.email && isContacted(dm.email));
     }
     return selectedBrand.decision_maker_email
       ? isContacted(selectedBrand.decision_maker_email)
       : false;
   }, [selectedBrand, isContacted]);
 
   const listToDelete = lists.find((l) => l.id === deleteListId);
 
   return (
     <DashboardLayout>
       <div className="p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto">
         {/* Header */}
         <div className="flex items-center gap-3 mb-6">
           <Button
             variant="ghost"
             size="icon"
             className="h-9 w-9"
             onClick={() => navigate("/brands")}
           >
             <ArrowLeft className="h-5 w-5" />
           </Button>
           <div className="flex-1">
             <h1 className="text-2xl md:text-3xl font-bold text-foreground flex items-center gap-2">
               <FolderOpen className="h-7 w-7 text-primary" />
               My Lists
             </h1>
           </div>
         </div>
 
         {/* Loading state */}
         {listsLoading ? (
           <div className="flex items-center justify-center py-12">
             <Loader2 className="h-8 w-8 animate-spin text-primary" />
           </div>
         ) : lists.length === 0 ? (
           /* Empty state - no lists */
           <div className="text-center py-16">
             <FolderOpen className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-50" />
             <h3 className="text-lg font-semibold text-foreground mb-2">No lists yet</h3>
             <p className="text-muted-foreground mb-6">
               Create a list to organize your brands
             </p>
             <div className="flex gap-2 justify-center max-w-sm mx-auto">
               <Input
                 placeholder="New list name..."
                 value={newListName}
                 onChange={(e) => setNewListName(e.target.value)}
                 onKeyDown={handleKeyDown}
                 disabled={isCreating}
               />
               <Button onClick={handleCreateList} disabled={!newListName.trim() || isCreating}>
                 {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
               </Button>
             </div>
           </div>
         ) : (
           /* Tabs interface */
           <Tabs value={activeList?.id || ""} onValueChange={handleTabChange} className="w-full">
             {/* Tabs List with horizontal scroll */}
              <div className="flex flex-col gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <ScrollArea className="flex-1 whitespace-nowrap">
                    <TabsList className="inline-flex h-10 bg-muted p-1">
                      {lists.map((list) => (
                        <TabsTrigger
                          key={list.id}
                          value={list.id}
                          className="relative px-4 gap-2 data-[state=active]:bg-background"
                        >
                          {list.is_default && (
                            <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500" />
                          )}
                          <span className="max-w-[120px] truncate">{list.name}</span>
                          <Badge variant="secondary" className="h-5 px-1.5 text-xs ml-1">
                            {list.brand_count}
                          </Badge>
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    <ScrollBar orientation="horizontal" className="invisible" />
                  </ScrollArea>

                  {/* Create list inline - desktop only */}
                  <div className="hidden md:flex gap-2 shrink-0">
                    <Input
                      placeholder="New list..."
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={isCreating}
                      className="w-40"
                    />
                    <Button
                      size="icon"
                      onClick={handleCreateList}
                      disabled={!newListName.trim() || isCreating}
                    >
                      {isCreating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Create list - mobile only */}
                <div className="flex md:hidden gap-2">
                  <Input
                    placeholder="New list..."
                    value={newListName}
                    onChange={(e) => setNewListName(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isCreating}
                    className="flex-1"
                  />
                  <Button
                    size="icon"
                    onClick={handleCreateList}
                    disabled={!newListName.trim() || isCreating}
                  >
                    {isCreating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
 
             {/* Tab Content */}
             {lists.map((list) => (
               <TabsContent key={list.id} value={list.id} className="mt-0">
                 {/* List header with actions */}
                 <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                   <div className="flex items-center gap-2">
                     <Button
                       onClick={handleCreateCampaign}
                       disabled={
                         isLoadingBrands || (brandsCache.get(list.id)?.length || 0) === 0
                       }
                       className="gap-2"
                     >
                        <Megaphone className="h-4 w-4" />
                        Create Campaign
                     </Button>
                     {!list.is_default && (
                       <Button
                         variant="outline"
                         size="icon"
                         className="text-destructive hover:text-destructive hover:bg-destructive/10"
                         onClick={() => setDeleteListId(list.id)}
                       >
                         <Trash2 className="h-4 w-4" />
                       </Button>
                     )}
                   </div>
                   <p className="text-sm text-muted-foreground">
                     {isLoadingBrands ? (
                       "Loading..."
                     ) : (
                       <>
                         {brandsCache.get(list.id)?.length || 0} brand
                         {(brandsCache.get(list.id)?.length || 0) !== 1 ? "s" : ""}
                       </>
                     )}
                   </p>
                 </div>
 
                 {/* Brands Grid */}
                 {isLoadingBrands ? (
                   <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                     {Array.from({ length: 8 }).map((_, i) => (
                       <BrandCardSkeleton key={i} />
                     ))}
                   </div>
                 ) : (brandsCache.get(list.id)?.length || 0) === 0 ? (
                   <div className="text-center py-16">
                     <Heart className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                     <p className="font-medium text-foreground">No brands in this list</p>
                     <p className="text-sm text-muted-foreground mt-1">
                       Add brands from the directory to get started
                     </p>
                     <Button
                       variant="outline"
                       className="mt-4"
                       onClick={() => navigate("/brands")}
                     >
                       Browse Brands
                     </Button>
                   </div>
                 ) : (
                   <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                     {(brandsCache.get(list.id) || []).map((brand) => (
                       <div key={brand.id} className="relative group">
                         <BrandDirectoryCard
                           brand={brand}
                           onClick={() => handleBrandClick(brand)}
                           showAddToList={false}
                         />
                         {/* Remove button */}
                         <Button
                           variant="destructive"
                           size="icon"
                           className={cn(
                             "absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
                             removingIds.has(brand.id) && "opacity-100"
                           )}
                           onClick={(e) => {
                             e.stopPropagation();
                             handleRemoveBrand(brand.id);
                           }}
                           disabled={removingIds.has(brand.id)}
                         >
                           {removingIds.has(brand.id) ? (
                             <Loader2 className="h-3 w-3 animate-spin" />
                           ) : (
                             <X className="h-3 w-3" />
                           )}
                         </Button>
                       </div>
                     ))}
                   </div>
                 )}
               </TabsContent>
             ))}
           </Tabs>
         )}
       </div>
 
       {/* Delete Confirmation Dialog */}
       <AlertDialog open={!!deleteListId} onOpenChange={(open) => !open && setDeleteListId(null)}>
         <AlertDialogContent>
           <AlertDialogHeader>
             <AlertDialogTitle>Delete list?</AlertDialogTitle>
             <AlertDialogDescription>
               Are you sure you want to delete "{listToDelete?.name}"? This will remove all
               brands from this list. This action cannot be undone.
             </AlertDialogDescription>
           </AlertDialogHeader>
           <AlertDialogFooter>
             <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
             <AlertDialogAction
               onClick={handleDeleteList}
               disabled={isDeleting}
               className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
             >
               {isDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
               Delete
             </AlertDialogAction>
           </AlertDialogFooter>
         </AlertDialogContent>
       </AlertDialog>
 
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
       <GmailConnectionPrompt open={gmailPromptOpen} onOpenChange={setGmailPromptOpen} />
 
       {/* Create Campaign from List Dialog */}
       <CreateCampaignFromListDialog
         open={createCampaignDialogOpen}
         onOpenChange={setCreateCampaignDialogOpen}
         list={activeList}
         brandIds={listBrandIds}
       />
     </DashboardLayout>
   );
 };
 
 export default BrandLists;