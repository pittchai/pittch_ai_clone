import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Loader2, ArrowRight, Eye, EyeOff, Check, X, Clock, ShieldCheck, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { trackPartneroSignup } from "@/lib/partnero";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

const GoogleIcon = () => (
  <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

interface AccountCreationScreenProps {
  onSuccess: () => void;
  redirectUrl?: string;
}

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const passwordRequirements: PasswordRequirement[] = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "One number", test: (p) => /[0-9]/.test(p) },
];

const COOLDOWN_SECONDS = 60;

const validateEmail = (email: string): string | null => {
  if (!email.trim()) return null;
  if (!email.includes("@")) return "Email must contain @";
  const [local, domain] = email.split("@");
  if (!local) return "Email is missing the part before @";
  if (!domain) return "Email is missing the domain after @";
  if (!domain.includes(".")) return "Domain must contain a period (e.g., .com)";
  const [, tld] = domain.split(".");
  if (!tld || tld.length < 2) return "Please enter a valid domain (e.g., gmail.com)";
  return null;
};

export const AccountCreationScreen = ({ onSuccess, redirectUrl }: AccountCreationScreenProps) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showRequirements, setShowRequirements] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  
  const emailError = emailTouched ? validateEmail(email) : null;
  
  // Email verification state
  const [showVerification, setShowVerification] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [canResend, setCanResend] = useState(false);

  const allRequirementsMet = passwordRequirements.every((req) => req.test(password));

  const startCountdown = () => {
    setCountdown(COOLDOWN_SECONDS);
    setCanResend(false);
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
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, "0")}` : `${secs}s`;
  };

  const sendVerificationEmail = async (userEmail: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email", {
        body: { 
          email: userEmail, 
          type: "signup",
          origin: window.location.origin
        },
      });

      if (error) {
        console.error("Error sending verification email:", error);
        return false;
      }

      return data?.success === true;
    } catch (error) {
      console.error("Error calling send-auth-email:", error);
      return false;
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/onboarding`,
        },
      });
      if (error) {
        toast.error(error.message);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to sign up with Google");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    const emailValidationError = validateEmail(email);
    if (emailValidationError) {
      toast.error(emailValidationError);
      return;
    }

    if (!allRequirementsMet) {
      toast.error("Please meet all password requirements");
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message.includes("already registered")) {
          toast.error("This email is already registered. Please sign in instead.");
        } else {
          toast.error(error.message);
        }
        return;
      }

      if (data.user) {
        // Track signup for Partnero affiliate program
        trackPartneroSignup(email);
        
        // Send verification email
        const emailSent = await sendVerificationEmail(email.trim());
        
        if (emailSent) {
          setPendingEmail(email.trim());
          setShowVerification(true);
          startCountdown();
          toast.success("Account created! Please verify your email.");
        } else {
          toast.error("Failed to send verification email. Please try again.");
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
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
        // Sign out the user after successful verification
        // User must manually login
        await supabase.auth.signOut();
        toast.success("Email verified! Please sign in to continue.");
        // Redirect to login page (use provided redirect URL if available)
        window.location.href = redirectUrl || "/auth?mode=login";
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

  const handleResendCode = async () => {
    if (!canResend) return;
    
    setResending(true);
    try {
      const emailSent = await sendVerificationEmail(pendingEmail);
      if (emailSent) {
        toast.success("Verification code resent! Check your inbox.");
        setOtpCode("");
        startCountdown();
      } else {
        toast.error("Failed to resend verification code. Please try again.");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to resend verification code.");
    } finally {
      setResending(false);
    }
  };

  const handleChangeEmail = () => {
    setShowVerification(false);
    setPendingEmail("");
    setOtpCode("");
    setPassword("");
  };

  // Show verification screen
  if (showVerification) {
    return (
      <div className="w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
        <Card className="p-6 border border-border bg-card text-center">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldCheck className="w-8 h-8 text-amber-600" />
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-2">Enter verification code</h2>
          <p className="text-muted-foreground mb-2">We've sent a 6-digit code to</p>
          <p className="font-medium text-foreground mb-1">{pendingEmail}</p>
          <button
            onClick={handleChangeEmail}
            className="text-sm text-primary hover:underline mb-6"
          >
            Wrong email? Change it
          </button>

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

          <p className="text-sm text-muted-foreground mb-6">
            This code expires in 10 minutes.
          </p>

          <div className="space-y-3">
            <Button
              onClick={handleVerifyCode}
              className="w-full h-12 text-base rounded-full bg-primary hover:bg-primary/90"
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
              onClick={handleResendCode}
              variant="outline"
              className="w-full h-12 text-base rounded-full"
              disabled={resending || !canResend}
            >
              {resending ? (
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
              onClick={handleChangeEmail}
              className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 mx-auto mt-4"
            >
              <ArrowLeft className="h-4 w-4" />
              Use a different email
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="text-center mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
          Create your account
        </h2>
        <p className="text-muted-foreground">
          Start Landing UGC Deals Faster
        </p>
      </div>

      <Card className="p-6 border border-border bg-card">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              placeholder="you@example.com"
              className={`h-12 ${emailError ? "border-destructive focus-visible:ring-destructive" : ""}`}
              disabled={isLoading}
              required
            />
            {emailError && (
              <p className="text-sm text-destructive">{emailError}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-foreground">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setShowRequirements(true)}
                placeholder="Create a strong password"
                className="h-12 pr-10"
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            {showRequirements && password.length > 0 && (
              <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-2 animate-in fade-in duration-200">
                {passwordRequirements.map((req, index) => {
                  const passed = req.test(password);
                  return (
                    <div key={index} className="flex items-center gap-2 text-sm">
                      {passed ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <X className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className={passed ? "text-emerald-600" : "text-muted-foreground"}>
                        {req.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full h-12 text-base rounded-full bg-primary hover:bg-primary/90"
            disabled={isLoading || googleLoading || !allRequirementsMet}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Continue
                <ArrowRight className="ml-2 h-5 w-5" />
              </>
            )}
          </Button>

          {/* Divider */}
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">or</span>
            </div>
          </div>

          {/* Google OAuth Button */}
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full h-12 text-base rounded-full"
            disabled={isLoading || googleLoading}
            onClick={handleGoogleSignUp}
          >
            {googleLoading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <GoogleIcon />
                Sign up with Google
              </>
            )}
          </Button>
        </form>
      </Card>

      <p className="text-center text-sm text-muted-foreground mt-6">
        Already have an account?{" "}
        <a href="/auth" className="text-primary hover:underline font-medium">
          Sign in
        </a>
      </p>
    </div>
  );
};
