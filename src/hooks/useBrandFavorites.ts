import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UseBrandFavoritesReturn {
  favorites: Set<string>;
  isLoading: boolean;
  isFavorite: (leadId: string) => boolean;
  toggleFavorite: (leadId: string) => Promise<boolean>;
  refetch: () => Promise<void>;
  favoritesCount: number;
}

export const useBrandFavorites = (): UseBrandFavoritesReturn => {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // Fetch user ID
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id || null);
    };
    getUser();
  }, []);

  // Fetch favorites
  const fetchFavorites = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("brand_favorites")
        .select("lead_id")
        .eq("user_id", userId);

      if (error) throw error;

      const favoriteIds = new Set((data || []).map((f) => f.lead_id));
      setFavorites(favoriteIds);
    } catch (err) {
      console.error("Error fetching favorites:", err);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      fetchFavorites();
    }
  }, [userId, fetchFavorites]);

  const isFavorite = useCallback((leadId: string) => {
    return favorites.has(leadId);
  }, [favorites]);

  const toggleFavorite = useCallback(async (leadId: string): Promise<boolean> => {
    if (!userId) return false;

    const isCurrentlyFavorite = favorites.has(leadId);

    try {
      if (isCurrentlyFavorite) {
        // Remove from favorites
        const { error } = await supabase
          .from("brand_favorites")
          .delete()
          .eq("user_id", userId)
          .eq("lead_id", leadId);

        if (error) throw error;

        setFavorites((prev) => {
          const next = new Set(prev);
          next.delete(leadId);
          return next;
        });
        return false; // Now not a favorite
      } else {
        // Add to favorites
        const { error } = await supabase
          .from("brand_favorites")
          .insert({ user_id: userId, lead_id: leadId });

        if (error) throw error;

        setFavorites((prev) => {
          const next = new Set(prev);
          next.add(leadId);
          return next;
        });
        return true; // Now a favorite
      }
    } catch (err) {
      console.error("Error toggling favorite:", err);
      throw err;
    }
  }, [userId, favorites]);

  return {
    favorites,
    isLoading,
    isFavorite,
    toggleFavorite,
    refetch: fetchFavorites,
    favoritesCount: favorites.size,
  };
};
