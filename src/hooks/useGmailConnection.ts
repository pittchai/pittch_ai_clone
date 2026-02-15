import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UseGmailConnectionReturn {
  isConnected: boolean;
  connectedEmail: string | null;
  loading: boolean;
  refetch: () => Promise<void>;
}

export function useGmailConnection(): UseGmailConnectionReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchConnection = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsConnected(false);
        setConnectedEmail(null);
        return;
      }

      // Use secure RPC function instead of direct table access
      // This prevents exposure of OAuth tokens to the client
      const { data, error } = await supabase
        .rpc('has_email_provider', { 
          p_user_id: user.id, 
          p_provider: 'gmail' 
        });

      if (error) {
        console.error('Error fetching Gmail connection:', error);
        setIsConnected(false);
        setConnectedEmail(null);
        return;
      }

      if (data && data.length > 0 && data[0].is_connected) {
        setIsConnected(true);
        setConnectedEmail(data[0].email_address);
      } else {
        setIsConnected(false);
        setConnectedEmail(null);
      }
    } catch (error) {
      console.error('Error checking Gmail connection:', error);
      setIsConnected(false);
      setConnectedEmail(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConnection();
  }, [fetchConnection]);

  return {
    isConnected,
    connectedEmail,
    loading,
    refetch: fetchConnection,
  };
}
