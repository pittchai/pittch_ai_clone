import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Logo from "@/components/Logo";
import { CheckCircle2, XCircle, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

type VerificationState = "verifying" | "success" | "error";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<VerificationState>("verifying");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");

  useEffect(() => {
    const token = searchParams.get("token");

    if (!token) {
      setState("error");
      setErrorMessage("Invalid verification link. Please request a new one.");
      return;
    }

    verifyToken(token);
  }, [searchParams]);

  const verifyToken = async (token: string) => {
    try {
      const { data, error } = await supabase.functions.invoke(
        `verify-email-token?token=${token}`,
        { method: "GET" }
      );

      if (error) {
        console.error("Verification error:", error);
        setState("error");
        setErrorMessage("Failed to verify email. Please try again.");
        return;
      }

      if (data?.success) {
        setState("success");
        setVerifiedEmail(data.email || "");
        
        // Sign out any existing session - user must manually login
        await supabase.auth.signOut();
        
        toast.success("Email verified! Please sign in to continue.");
        setTimeout(() => {
          navigate("/auth?mode=login", { replace: true });
        }, 2000);
      } else {
        setState("error");
        setErrorMessage(data?.error || "Invalid or expired verification link.");
      }
    } catch (error: any) {
      console.error("Error verifying email:", error);
      setState("error");
      setErrorMessage("An unexpected error occurred. Please try again.");
    }
  };

  const handleResendEmail = () => {
    // Navigate to signup to resend verification
    navigate("/auth?mode=signup");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
      <Card className="w-full max-w-md p-8 bg-white rounded-2xl shadow-lg border-0 text-center">
        <div className="flex items-center justify-center mb-6">
          <Link to="/">
            <Logo size="lg" />
          </Link>
        </div>

        {state === "verifying" && (
          <>
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Loader2 className="w-8 h-8 text-amber-600 animate-spin" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Verifying your email...
            </h1>
            <p className="text-gray-500">
              Please wait while we verify your email address.
            </p>
          </>
        )}

        {state === "success" && (
          <>
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Email verified!
            </h1>
            <p className="text-gray-500 mb-6">
              {verifiedEmail && (
                <>
                  <span className="font-medium text-gray-700">{verifiedEmail}</span>
                  <br />
                </>
              )}
              Redirecting you to sign in...
            </p>
            <div className="flex justify-center">
              <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
            </div>
          </>
        )}

        {state === "error" && (
          <>
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Verification failed
            </h1>
            <p className="text-gray-500 mb-6">{errorMessage}</p>
            <div className="space-y-3">
              <Button
                onClick={handleResendEmail}
                className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-lg h-11 font-medium"
              >
                <Mail className="w-4 h-4 mr-2" />
                Request new verification email
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/auth?mode=login")}
                className="w-full rounded-lg h-11"
              >
                Back to sign in
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default VerifyEmail;
