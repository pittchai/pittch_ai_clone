import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ArrowLeft, Clock, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Logo from "@/components/Logo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

interface EmailPendingScreenProps {
  pendingEmail: string;
  onBackToSignIn: () => void;
  onVerificationSuccess?: () => void;
}

const COOLDOWN_SECONDS = 60;

export const EmailPendingScreen = ({ pendingEmail, onBackToSignIn, onVerificationSuccess }: EmailPendingScreenProps) => {
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(COOLDOWN_SECONDS);
  const [canResend, setCanResend] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    // Start countdown on mount
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const sendVerificationEmail = async (email: string) => {
    try {
      const { error } = await supabase.functions.invoke("send-auth-email", {
        body: { email, type: "signup" },
      });
      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Error sending verification email:", error);
      return false;
    }
  };

  const handleVerifyCode = async () => {
    if (otpCode.length !== 6) {
      toast.error("Please enter the 6-digit code");
      return;
    }

    setVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email?action=verify", {
        body: { email: pendingEmail, code: otpCode, type: "signup" },
      });

      if (error) throw error;

      if (data?.valid) {
        // Clear the pending verification state
        sessionStorage.removeItem("pendingVerificationEmail");
        // Sign out the user - they must manually login
        await supabase.auth.signOut();
        toast.success("Email verified! Please sign in to continue.");
        // Call the success callback to update parent state and show login form
        if (onVerificationSuccess) {
          onVerificationSuccess();
        } else {
          // Fallback to navigation if no callback provided
          navigate("/auth?mode=login");
        }
      } else {
        toast.error(data?.error || "Invalid or expired code. Please try again.");
        setOtpCode("");
      }
    } catch (error: any) {
      toast.error(error.message || "Verification failed. Please try again.");
      setOtpCode("");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendVerification = async () => {
    if (!canResend) return;
    
    setLoading(true);
    try {
      const emailSent = await sendVerificationEmail(pendingEmail);
      if (emailSent) {
        toast.success("Verification code resent! Check your inbox.");
        // Reset countdown
        setCountdown(COOLDOWN_SECONDS);
        setCanResend(false);
        setOtpCode("");
        // Restart the timer
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              setCanResend(true);
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } else {
        toast.error("Failed to resend verification code. Please try again.");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to resend verification code.");
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, "0")}` : `${secs}s`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
      <Card className="w-full max-w-md p-6 sm:p-8 bg-white rounded-2xl shadow-lg border-0 text-center">
        <div className="flex items-center justify-center mb-6">
          <Link to="/">
            <Logo size="lg" />
          </Link>
        </div>

        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShieldCheck className="w-8 h-8 text-amber-600" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">Enter verification code</h1>
        <p className="text-gray-500 mb-2">We've sent a 6-digit code to</p>
        <p className="font-medium text-gray-900 mb-6">{pendingEmail}</p>

        {/* OTP Input */}
        <div className="flex justify-center mb-6">
          <InputOTP
            maxLength={6}
            value={otpCode}
            onChange={(value) => setOtpCode(value)}
            disabled={verifying}
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </div>

        <p className="text-sm text-gray-500 mb-6">
          This code expires in 10 minutes.
        </p>

        <div className="space-y-3">
          <Button
            onClick={handleVerifyCode}
            className="w-full rounded-lg min-h-[48px] h-12 sm:h-11 bg-amber-500 hover:bg-amber-600 text-white"
            disabled={verifying || otpCode.length !== 6}
          >
            {verifying ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying...
              </span>
            ) : (
              "Verify Code"
            )}
          </Button>

          <Button
            onClick={handleResendVerification}
            variant="outline"
            className="w-full rounded-lg min-h-[48px] h-12 sm:h-11"
            disabled={loading || !canResend}
          >
            {loading ? (
              "Sending..."
            ) : canResend ? (
              "Resend code"
            ) : (
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Resend in {formatTime(countdown)}
              </span>
            )}
          </Button>

          <button
            onClick={onBackToSignIn}
            className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mx-auto min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </button>
        </div>
      </Card>
    </div>
  );
};
