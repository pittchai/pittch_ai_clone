import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "pittch_read_replies";

export const useUnreadReplies = () => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadReplyIds, setUnreadReplyIds] = useState<Set<string>>(new Set());
  const [allReplyIds, setAllReplyIds] = useState<string[]>([]);

  // Get read reply IDs from localStorage
  const getReadReplies = useCallback((): Set<string> => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  }, []);

  // Save read reply IDs to localStorage
  const saveReadReplies = useCallback((ids: Set<string>) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch (e) {
      console.error("Failed to save read replies:", e);
    }
  }, []);

  // Mark specific replies as read
  const markAsRead = useCallback((replyIds: string[]) => {
    const readReplies = getReadReplies();
    replyIds.forEach(id => readReplies.add(id));
    saveReadReplies(readReplies);
    
    setUnreadReplyIds(prev => {
      const newSet = new Set(prev);
      replyIds.forEach(id => newSet.delete(id));
      return newSet;
    });
    setUnreadCount(prev => Math.max(0, prev - replyIds.length));
  }, [getReadReplies, saveReadReplies]);

  // Mark all replies as read
  const markAllAsRead = useCallback(() => {
    const readReplies = getReadReplies();
    allReplyIds.forEach(id => readReplies.add(id));
    saveReadReplies(readReplies);
    setUnreadReplyIds(new Set());
    setUnreadCount(0);
  }, [allReplyIds, getReadReplies, saveReadReplies]);

  // Check if a specific reply is unread
  const isUnread = useCallback((replyId: string): boolean => {
    return unreadReplyIds.has(replyId);
  }, [unreadReplyIds]);

  // Fetch and calculate unread replies using RPC to bypass 1000 row limit
  const fetchUnreadReplies = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Use RPC function to get all reply IDs (bypasses 1000 row limit)
    const { data: replies, error } = await supabase
      .rpc("get_user_reply_ids", { p_user_id: user.id });

    if (error) {
      console.error("Error fetching reply IDs:", error);
      return;
    }

    if (!replies) return;

    const replyIds = replies.map((r: { reply_id: string }) => r.reply_id);
    setAllReplyIds(replyIds);

    const readReplies = getReadReplies();
    const unread = replyIds.filter((id: string) => !readReplies.has(id));
    
    setUnreadReplyIds(new Set(unread));
    setUnreadCount(unread.length);
  }, [getReadReplies]);

  // Initial fetch and real-time subscription
  useEffect(() => {
    fetchUnreadReplies();

    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const channel = supabase
        .channel('unread-replies')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'email_replies',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('New reply received:', payload);
            const newId = (payload.new as { id: string }).id;
            setUnreadReplyIds(prev => new Set([...prev, newId]));
            setUnreadCount(prev => prev + 1);
            setAllReplyIds(prev => [...prev, newId]);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    };

    const cleanupPromise = setupSubscription();
    return () => {
      cleanupPromise.then(cleanup => cleanup?.());
    };
  }, [fetchUnreadReplies]);

  return {
    unreadCount,
    unreadReplyIds,
    isUnread,
    markAsRead,
    markAllAsRead,
    refetch: fetchUnreadReplies,
  };
};
