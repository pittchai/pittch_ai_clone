 import { useState, useEffect, useCallback } from "react";
 import { supabase } from "@/integrations/supabase/client";
 
 export interface BrandList {
   id: string;
   name: string;
   description: string | null;
   is_default: boolean;
   created_at: string;
   updated_at: string;
   brand_count: number;
 }
 
 export interface BrandListItem {
   id: string;
   list_id: string;
   lead_id: string;
   added_at: string;
 }
 
 interface UseBrandListsReturn {
   lists: BrandList[];
   isLoading: boolean;
   error: string | null;
   createList: (name: string, description?: string) => Promise<BrandList | null>;
   deleteList: (listId: string) => Promise<boolean>;
   updateList: (listId: string, updates: { name?: string; description?: string }) => Promise<boolean>;
   addToList: (listId: string, leadId: string) => Promise<boolean>;
   removeFromList: (listId: string, leadId: string) => Promise<boolean>;
   getListBrands: (listId: string) => Promise<string[]>;
   getBrandLists: (leadId: string) => Promise<string[]>;
   isInList: (listId: string, leadId: string) => boolean;
   refetch: () => Promise<void>;
   ensureFavoritesList: () => Promise<BrandList | null>;
   listItems: Map<string, Set<string>>; // listId -> Set of leadIds
 }
 
 export const useBrandLists = (): UseBrandListsReturn => {
   const [lists, setLists] = useState<BrandList[]>([]);
   const [listItems, setListItems] = useState<Map<string, Set<string>>>(new Map());
   const [isLoading, setIsLoading] = useState(true);
   const [error, setError] = useState<string | null>(null);
   const [userId, setUserId] = useState<string | null>(null);
 
   // Fetch user ID
   useEffect(() => {
     const getUser = async () => {
       const { data: { user } } = await supabase.auth.getUser();
       setUserId(user?.id || null);
     };
     getUser();
   }, []);
 
   // Fetch lists with brand counts
   const fetchLists = useCallback(async () => {
     if (!userId) {
       setIsLoading(false);
       return;
     }
 
     setIsLoading(true);
     setError(null);
 
     try {
       // Fetch lists
       const { data: listsData, error: listsError } = await supabase
         .from("brand_lists")
         .select("*")
         .eq("user_id", userId)
         .order("is_default", { ascending: false })
         .order("created_at", { ascending: false });
 
       if (listsError) throw listsError;
 
       // Fetch all items for these lists
       const listIds = (listsData || []).map(l => l.id);
       let itemsData: { list_id: string; lead_id: string }[] = [];
       
       if (listIds.length > 0) {
         const { data: items, error: itemsError } = await supabase
           .from("brand_list_items")
           .select("list_id, lead_id")
           .in("list_id", listIds);
 
         if (itemsError) throw itemsError;
         itemsData = items || [];
       }
 
       // Build list items map
       const itemsMap = new Map<string, Set<string>>();
       for (const item of itemsData) {
         if (!itemsMap.has(item.list_id)) {
           itemsMap.set(item.list_id, new Set());
         }
         itemsMap.get(item.list_id)!.add(item.lead_id);
       }
       setListItems(itemsMap);
 
       // Add brand counts to lists
       const listsWithCounts: BrandList[] = (listsData || []).map(list => ({
         ...list,
         brand_count: itemsMap.get(list.id)?.size || 0,
       }));
 
       setLists(listsWithCounts);
     } catch (err) {
       console.error("Error fetching lists:", err);
       setError("Failed to load lists");
     } finally {
       setIsLoading(false);
     }
   }, [userId]);
 
   useEffect(() => {
     if (userId) {
       fetchLists();
     }
   }, [userId, fetchLists]);
 
   // Ensure user has a default Favorites list
   const ensureFavoritesList = useCallback(async (): Promise<BrandList | null> => {
     if (!userId) return null;
 
     // Check if already exists
     const existing = lists.find(l => l.is_default);
     if (existing) return existing;
 
     try {
       const { data, error } = await supabase
         .from("brand_lists")
         .insert({ user_id: userId, name: "Favorites", is_default: true })
         .select()
         .single();
 
       if (error) {
         // Might already exist due to race condition
         if (error.code === "23505") {
           await fetchLists();
           return lists.find(l => l.is_default) || null;
         }
         throw error;
       }
 
       const newList: BrandList = { ...data, brand_count: 0 };
       setLists(prev => [newList, ...prev]);
       return newList;
     } catch (err) {
       console.error("Error creating favorites list:", err);
       return null;
     }
   }, [userId, lists, fetchLists]);
 
   const createList = useCallback(async (name: string, description?: string): Promise<BrandList | null> => {
     if (!userId) return null;
 
     try {
       const { data, error } = await supabase
         .from("brand_lists")
         .insert({ user_id: userId, name, description: description || null })
         .select()
         .single();
 
       if (error) throw error;
 
       const newList: BrandList = { ...data, brand_count: 0 };
       setLists(prev => {
         // Insert after default lists
         const defaultLists = prev.filter(l => l.is_default);
         const otherLists = prev.filter(l => !l.is_default);
         return [...defaultLists, newList, ...otherLists];
       });
       return newList;
     } catch (err) {
       console.error("Error creating list:", err);
       return null;
     }
   }, [userId]);
 
   const deleteList = useCallback(async (listId: string): Promise<boolean> => {
     try {
       const { error } = await supabase
         .from("brand_lists")
         .delete()
         .eq("id", listId);
 
       if (error) throw error;
 
       setLists(prev => prev.filter(l => l.id !== listId));
       setListItems(prev => {
         const next = new Map(prev);
         next.delete(listId);
         return next;
       });
       return true;
     } catch (err) {
       console.error("Error deleting list:", err);
       return false;
     }
   }, []);
 
   const updateList = useCallback(async (listId: string, updates: { name?: string; description?: string }): Promise<boolean> => {
     try {
       const { error } = await supabase
         .from("brand_lists")
         .update(updates)
         .eq("id", listId);
 
       if (error) throw error;
 
       setLists(prev => prev.map(l => 
         l.id === listId ? { ...l, ...updates } : l
       ));
       return true;
     } catch (err) {
       console.error("Error updating list:", err);
       return false;
     }
   }, []);
 
   const addToList = useCallback(async (listId: string, leadId: string): Promise<boolean> => {
     try {
       const { error } = await supabase
         .from("brand_list_items")
         .insert({ list_id: listId, lead_id: leadId });
 
       if (error) {
         // Ignore duplicate
         if (error.code === "23505") return true;
         throw error;
       }
 
       setListItems(prev => {
         const next = new Map(prev);
         if (!next.has(listId)) {
           next.set(listId, new Set());
         }
         next.get(listId)!.add(leadId);
         return next;
       });
 
       setLists(prev => prev.map(l => 
         l.id === listId ? { ...l, brand_count: l.brand_count + 1 } : l
       ));
 
       return true;
     } catch (err) {
       console.error("Error adding to list:", err);
       return false;
     }
   }, []);
 
   const removeFromList = useCallback(async (listId: string, leadId: string): Promise<boolean> => {
     try {
       const { error } = await supabase
         .from("brand_list_items")
         .delete()
         .eq("list_id", listId)
         .eq("lead_id", leadId);
 
       if (error) throw error;
 
       setListItems(prev => {
         const next = new Map(prev);
         next.get(listId)?.delete(leadId);
         return next;
       });
 
       setLists(prev => prev.map(l => 
         l.id === listId ? { ...l, brand_count: Math.max(0, l.brand_count - 1) } : l
       ));
 
       return true;
     } catch (err) {
       console.error("Error removing from list:", err);
       return false;
     }
   }, []);
 
   const getListBrands = useCallback(async (listId: string): Promise<string[]> => {
     try {
       const { data, error } = await supabase
         .from("brand_list_items")
         .select("lead_id")
         .eq("list_id", listId);
 
       if (error) throw error;
       return (data || []).map(d => d.lead_id);
     } catch (err) {
       console.error("Error getting list brands:", err);
       return [];
     }
   }, []);
 
   const getBrandLists = useCallback(async (leadId: string): Promise<string[]> => {
     try {
       const { data, error } = await supabase
         .from("brand_list_items")
         .select("list_id")
         .eq("lead_id", leadId);
 
       if (error) throw error;
       return (data || []).map(d => d.list_id);
     } catch (err) {
       console.error("Error getting brand lists:", err);
       return [];
     }
   }, []);
 
   const isInList = useCallback((listId: string, leadId: string): boolean => {
     return listItems.get(listId)?.has(leadId) || false;
   }, [listItems]);
 
   return {
     lists,
     isLoading,
     error,
     createList,
     deleteList,
     updateList,
     addToList,
     removeFromList,
     getListBrands,
     getBrandLists,
     isInList,
     refetch: fetchLists,
     ensureFavoritesList,
     listItems,
   };
 };