import { toast } from "sonner";

interface AIErrorResponse {
  error?: string;
  remaining?: number;
  redirectTo?: string;
  code?: string;
}

export const useAICreditsError = () => {
  const handleAIError = (error: AIErrorResponse | Error | string, statusCode?: number): boolean => {
    const errorMessage = typeof error === 'string' 
      ? error 
      : error instanceof Error 
        ? error.message 
        : error?.error || 'An error occurred';

    // Check for credit-related errors (402 status or specific messages)
    const isCreditError = 
      statusCode === 402 ||
      errorMessage.toLowerCase().includes('credit') ||
      errorMessage.toLowerCase().includes('exhausted') ||
      (typeof error === 'object' && 'code' in error && error.code === 'CREDITS_EXHAUSTED');

    const isRateLimitError = 
      statusCode === 429 ||
      errorMessage.toLowerCase().includes('rate limit');

    if (isCreditError) {
      toast.error("AI Credits Exhausted", {
        description: "You've used all your AI credits.",
        action: {
          label: "Upgrade",
          onClick: () => window.location.href = '/subscribe',
        },
        duration: 8000,
      });
      return true;
    }

    if (isRateLimitError) {
      toast.error("Too Many Requests", {
        description: "Please wait a moment before trying again.",
      });
      return true;
    }

    return false;
  };

  // Helper for fetch responses
  const handleFetchError = async (response: Response): Promise<boolean> => {
    if (!response.ok) {
      try {
        const errorData = await response.json();
        return handleAIError(errorData, response.status);
      } catch {
        return handleAIError(response.statusText, response.status);
      }
    }
    return false;
  };

  // Helper for supabase.functions.invoke errors
  const handleInvokeError = (error: any): boolean => {
    if (!error) return false;
    
    // Supabase invoke errors sometimes have status in context
    const statusCode = error?.status || error?.context?.status;
    return handleAIError(error, statusCode);
  };

  return { handleAIError, handleFetchError, handleInvokeError };
};

// Standalone function for use outside of React hooks
export const showAICreditError = () => {
  toast.error("AI Credits Exhausted", {
    description: "You've used all your AI credits.",
    action: {
      label: "Upgrade",
      onClick: () => window.location.href = '/subscribe',
    },
    duration: 8000,
  });
};

export const showRateLimitError = () => {
  toast.error("Too Many Requests", {
    description: "Please wait a moment before trying again.",
  });
};
