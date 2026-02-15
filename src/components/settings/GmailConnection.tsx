import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { Mail, Check, X, Loader2, RefreshCw, AlertTriangle, ShieldCheck } from "lucide-react";
import { GmailVerificationModal } from "./GmailVerificationModal";
import { useActionGate } from "@/hooks/useActionGate";
import UpgradeModal from "@/components/upgrade/UpgradeModal";

interface EmailProvider {
  provider: string;
  email_address: string;
  needs_reauth?: boolean;
}

interface ConnectionHealth {
  status: 'unknown' | 'healthy' | 'unhealthy';
  message?: string;
}

const GmailConnection = () => {
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connectionHealth, setConnectionHealth] = useState<ConnectionHealth>({ status: 'unknown' });
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  
  // Action gating for free users
  const { checkAndGate, showUpgradeModal, blockedAction, setShowUpgradeModal } = useActionGate();

  const fetchConnection = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Use secure RPC function instead of direct table access
      // This prevents exposure of OAuth tokens to the client
      const { data, error } = await supabase
        .rpc('has_email_provider', { 
          p_user_id: user.id, 
          p_provider: 'gmail' 
        });

      if (!error && data && data.length > 0) {
        const provider = data[0] as { is_connected: boolean; email_address: string; needs_reauth?: boolean };
        if (provider.is_connected) {
          setConnectedEmail(provider.email_address);
          // Check needs_reauth status from RPC result
          if (provider.needs_reauth) {
            setNeedsReauth(true);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching email connection:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConnection();
  }, [fetchConnection]);

  // Handle OAuth callback
  useEffect(() => {
    const handleCallback = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      const state = urlParams.get('state');

      if (code && state === 'gmail_oauth') {
        setConnecting(true);
        
        // Clear URL params
        window.history.replaceState({}, document.title, window.location.pathname);

        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            toast.error('Please log in to connect Gmail');
            return;
          }

          const redirectUrl = `${window.location.origin}/settings`;

          const { data, error } = await supabase.functions.invoke('gmail-oauth-callback', {
            body: { code, redirectUrl },
          });

          if (error) throw error;

          if (data.success) {
            setConnectedEmail(data.email);
            setNeedsReauth(false); // Clear reauth flag on successful reconnection
            toast.success(`Gmail connected: ${data.email}`);
          }
        } catch (error: unknown) {
          console.error('OAuth callback error:', error);
          toast.error('Failed to connect Gmail');
        } finally {
          setConnecting(false);
        }
      }
    };

    handleCallback();
  }, []);

  // Handle clicking "Connect Gmail" button - gate first, then show modal
  const handleConnectClick = () => {
    // Gate this action for free users BEFORE showing verification modal
    if (!checkAndGate('connect_gmail')) {
      return;
    }
    // If user is paid, show the verification modal
    setShowVerificationModal(true);
  };

  const handleConnect = async () => {
    
    setConnecting(true);
    try {
      // Don't include state in redirect_uri - it's a reserved OAuth parameter
      const redirectUrl = `${window.location.origin}/settings`;

      const { data, error } = await supabase.functions.invoke('gmail-oauth-start', {
        body: { redirectUrl, state: 'gmail_oauth' },
      });

      if (error) throw error;

      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error: unknown) {
      console.error('Error starting OAuth:', error);
      toast.error('Failed to start Gmail connection');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      // Call edge function to properly revoke OAuth tokens with Google
      const { data, error } = await supabase.functions.invoke('gmail-disconnect');

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || 'Failed to disconnect');
      }

      setConnectedEmail(null);
      setConnectionHealth({ status: 'unknown' });
      setNeedsReauth(false);
      
      if (data.revokedWithGoogle) {
        toast.success('Gmail access revoked and all data deleted');
      } else {
        toast.success('Gmail disconnected and data deleted');
      }
    } catch (error: unknown) {
      console.error('Error disconnecting:', error);
      toast.error('Failed to disconnect Gmail');
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setConnectionHealth({ status: 'unknown' });
    
    try {
      const { data, error } = await supabase.functions.invoke('test-gmail-connection');
      
      if (error) {
        setConnectionHealth({ status: 'unhealthy', message: error.message });
        toast.error('Connection test failed');
        return;
      }
      
      if (data.success) {
        setConnectionHealth({ status: 'healthy', message: data.message });
        toast.success('Gmail connection is healthy!');
      } else {
        setConnectionHealth({ status: 'unhealthy', message: data.error });
        
        if (data.code === 'SCOPE_MISSING' || data.code === 'SCOPE_INSUFFICIENT') {
          toast.error('Gmail needs to be reconnected with proper permissions.', { duration: 6000 });
        } else {
          toast.error(data.error || 'Connection test failed');
        }
      }
    } catch (error: unknown) {
      console.error('Error testing connection:', error);
      setConnectionHealth({ status: 'unhealthy', message: 'Failed to test connection' });
      toast.error('Failed to test connection');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
          <span className="text-gray-500">Loading email settings...</span>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-center gap-3 mb-4 sm:mb-6">
        <Mail className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Gmail Connection</h2>
      </div>

      <p className="text-sm text-gray-600 mb-2">
        Connect your Gmail account to send pitch emails directly from your email address for better deliverability and authenticity.
      </p>
      
      <p className="text-xs text-gray-500 mb-4 flex items-start gap-1">
        <ShieldCheck className="h-3 w-3 mt-0.5 flex-shrink-0" />
        <span>Pittch reads your inbox <strong>only</strong> to detect replies to emails you send through Pittch. We never access other emails, use your data for ads, or share it with third parties.</span>
      </p>

      {connectedEmail ? (
        <div className="space-y-4">
          {/* Reauth warning banner */}
          {needsReauth && (
            <Alert className="bg-red-50 border-red-200">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 text-sm">
                Your Gmail connection has expired. Please click <strong>Reconnect</strong> to continue receiving reply notifications and bounce detection.
              </AlertDescription>
            </Alert>
          )}
          
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Check className="h-4 w-4 text-green-500 shrink-0" />
              <span className="text-sm text-gray-700">Connected:</span>
              <Badge className="bg-green-100 text-green-700 border-0 text-xs sm:text-sm truncate max-w-[200px] sm:max-w-none">
                {connectedEmail}
              </Badge>
              {connectionHealth.status === 'healthy' && (
                <Badge className="bg-green-100 text-green-700 border-0 text-xs">
                  <ShieldCheck className="h-3 w-3 mr-1" />
                  Verified
                </Badge>
              )}
              {connectionHealth.status === 'unhealthy' && (
                <Badge className="bg-red-100 text-red-700 border-0 text-xs">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Issues
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                disabled={testing || connecting}
                className="text-green-600 border-green-200 hover:bg-green-50 min-h-[40px] flex-1 sm:flex-initial"
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4 mr-1" />
                )}
                {testing ? "Testing..." : "Test"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleConnect}
                disabled={connecting || testing}
                className="text-primary border-primary/30 hover:bg-primary/5 min-h-[40px] flex-1 sm:flex-initial"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Reconnect
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDisconnect}
                className="text-red-600 border-red-200 hover:bg-red-50 min-h-[40px] flex-1 sm:flex-initial"
              >
                <X className="h-4 w-4 mr-1" />
                Disconnect
              </Button>
            </div>
          </div>
          
          {connectionHealth.status === 'unhealthy' && connectionHealth.message && (
            <Alert className="bg-red-50 border-red-200">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 text-sm">
                {connectionHealth.message}
              </AlertDescription>
            </Alert>
          )}
          
          {connectionHealth.status === 'unknown' && (
            <Alert className="bg-amber-50 border-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-amber-800 text-sm">
                Click <strong>Test</strong> to verify Gmail has proper send permissions, or <strong>Reconnect</strong> if emails aren't sending.
              </AlertDescription>
            </Alert>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Button
            onClick={handleConnectClick}
            disabled={connecting}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 shadow-sm min-h-[44px] w-full sm:w-auto"
          >
            {connecting ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            {connecting ? "Connecting..." : "Connect Gmail"}
          </Button>
          
          <p className="text-xs text-gray-500">
            Pittch will send emails from your Gmail address and detect replies to update campaign status automatically.
          </p>
          
          <div className="mt-3 p-3 bg-gray-50 rounded-lg text-xs text-gray-600">
            <p className="font-medium mb-1">Permissions we request:</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li><strong>gmail.send</strong> - Send emails on your behalf</li>
              <li><strong>gmail.readonly</strong> - Detect replies to your pitch emails only</li>
            </ul>
          </div>
          
          <GmailVerificationModal
            open={showVerificationModal}
            onOpenChange={setShowVerificationModal}
            onConfirm={handleConnect}
            connecting={connecting}
          />
          
          {/* Free user upgrade modal */}
          {blockedAction && (
            <UpgradeModal
              open={showUpgradeModal}
              onOpenChange={setShowUpgradeModal}
              trigger={blockedAction}
            />
          )}
        </div>
      )}
    </Card>
  );
};

export default GmailConnection;
