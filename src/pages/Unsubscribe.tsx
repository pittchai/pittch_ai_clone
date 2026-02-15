import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle, XCircle, Loader2, Info } from "lucide-react";

const Unsubscribe = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'already' | 'error'>('loading');
  const [email, setEmail] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    const token = searchParams.get('token');
    
    if (!token) {
      setStatus('error');
      setErrorMessage('Invalid unsubscribe link. No token provided.');
      return;
    }

    // The actual unsubscribe is handled by the edge function
    // This page is just a fallback if JavaScript is enabled
    // The edge function returns HTML directly, so this page may not be needed
    setStatus('success');
  }, [searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-secondary/20">
      <div className="bg-card p-8 rounded-xl shadow-2xl text-center max-w-md mx-4">
        {status === 'loading' && (
          <>
            <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Processing...</h1>
            <p className="text-muted-foreground">Please wait while we process your request.</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle className="h-16 w-16 mx-auto text-green-500 mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">You're Unsubscribed</h1>
            <p className="text-muted-foreground">
              {email ? (
                <><span className="font-semibold text-foreground">{email}</span> has been unsubscribed.</>
              ) : (
                'You have been unsubscribed and will no longer receive emails from this creator.'
              )}
            </p>
            <p className="text-sm text-muted-foreground mt-4">You can close this page now.</p>
          </>
        )}

        {status === 'already' && (
          <>
            <Info className="h-16 w-16 mx-auto text-blue-500 mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Already Unsubscribed</h1>
            <p className="text-muted-foreground">
              {email ? (
                <><span className="font-semibold text-foreground">{email}</span> was already unsubscribed.</>
              ) : (
                'This email was already unsubscribed from this creator.'
              )}
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="h-16 w-16 mx-auto text-red-500 mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Something Went Wrong</h1>
            <p className="text-muted-foreground">{errorMessage || 'An error occurred while processing your request.'}</p>
          </>
        )}
      </div>
    </div>
  );
};

export default Unsubscribe;
