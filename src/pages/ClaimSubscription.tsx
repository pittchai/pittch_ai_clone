import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "sonner";
import { Loader2, Check, AlertCircle, Eye, EyeOff, ArrowRight, Gift } from "lucide-react";
import Logo from "@/components/Logo";
import { Confetti } from "@/components/onboarding/Confetti";
import { captureUtmParams, persistUtmToProfile } from "@/lib/utm-tracking";

type Step = "loading" | "error" | "signup" | "verify" | "success";

interface PendingSubscription {
  email: string;
  plan: string;
  couponCode?: string;
}

const ClaimSubscription = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = searchParams.get("session_id");

  const [step, setStep] = useState<Step>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [userExists, setUserExists] = useState(false);
  const [pending, setPending] = useState<PendingSubscription | null>(null);

  // Signup form state
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // OTP state
  const [otp, setOtp] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Success state
  const [showConfetti, setShowConfetti] = useState(false);

  // Capture UTM params on page load
  useEffect(() => {
    captureUtmParams();
  }, []);

  // Fetch pending subscription on mount
  useEffect(() => {
    if (!sessionId) {
      setErrorMessage("Invalid link. No session ID provided.");
      setStep("error");
      return;
    }

    const fetchPendingSubscription = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("claim-pending-subscription", {
          body: {},
          headers: {
            "Content-Type": "application/json",
          },
        });

        // Use GET-style call with query params
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/claim-pending-subscription?session_id=${sessionId}`,
          {
            method: "GET",
            headers: {
              "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
              "Content-Type": "application/json",
            },
          }
        );

        const result = await response.json();

        if (!response.ok || !result.valid) {
          if (result.userExists) {
            setUserExists(true);
            setErrorMessage("An account already exists with this email. Please login instead.");
          } else {
            setErrorMessage(result.error || "This subscription link is invalid or expired.");
          }
          setStep("error");
          return;
        }

        setPending({
          email: result.email,
          plan: result.plan,
          couponCode: result.couponCode,
        });
        setStep("signup");
      } catch (err) {
        console.error("Error fetching pending subscription:", err);
        setErrorMessage("Failed to load subscription details. Please try again.");
        setStep("error");
      }
    };

    fetchPendingSubscription();
  }, [sessionId]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      toast.error("Please enter your name");
      return;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke("claim-pending-subscription?action=signup", {
        body: {
          session_id: sessionId,
          full_name: fullName.trim(),
          password: password,
        },
      });

      if (error || !data?.success) {
        if (data?.userExists) {
          setUserExists(true);
          setErrorMessage("An account already exists with this email.");
          setStep("error");
          return;
        }
        throw new Error(data?.error || error?.message || "Failed to create account");
      }

      toast.success("Account created! Check your email for the verification code.");
      setStep("verify");
      setResendCooldown(60);
    } catch (err) {
      console.error("Signup error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify = async () => {
    if (otp.length !== 6) {
      toast.error("Please enter the 6-digit code");
      return;
    }

    setIsVerifying(true);

    try {
      const { data, error } = await supabase.functions.invoke("claim-pending-subscription?action=verify", {
        body: {
          session_id: sessionId,
          code: otp,
        },
      });

      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || "Invalid code");
      }

      // Sign in the user
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: pending!.email,
        password: password,
      });

      if (signInError) {
        console.error("Auto sign-in failed:", signInError);
        // Still show success, user can login manually
      } else if (signInData?.user?.id) {
        // Persist UTM tracking data to profile
        persistUtmToProfile(signInData.user.id).catch(err => 
          console.warn("Failed to persist UTM data:", err)
        );
      }

      setShowConfetti(true);
      setStep("success");
      toast.success("Welcome to Pittch! Your subscription is active.");

      // Redirect to onboarding after a moment
      setTimeout(() => {
        navigate("/onboarding");
      }, 3000);
    } catch (err) {
      console.error("Verification error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to verify code");
      setOtp("");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;

    try {
      const { error } = await supabase.functions.invoke("claim-pending-subscription?action=resend", {
        body: { session_id: sessionId },
      });

      if (error) throw error;

      toast.success("New verification code sent!");
      setResendCooldown(60);
      setOtp("");
    } catch (err) {
      console.error("Resend error:", err);
      toast.error("Failed to resend code");
    }
  };

  const planDisplayName = pending?.plan === "pro" ? "Pro" : "Growth";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4">
      {showConfetti && <Confetti />}
      
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <Link to="/">
            <Logo size="lg" />
          </Link>
        </div>

        {/* Loading State */}
        {step === "loading" && (
          <Card className="border-border/50 shadow-xl">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
              <p className="text-muted-foreground">Loading your subscription...</p>
            </CardContent>
          </Card>
        )}

        {/* Error State */}
        {step === "error" && (
          <Card className="border-destructive/30 shadow-xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-destructive" />
              </div>
              <CardTitle className="text-xl">Unable to Continue</CardTitle>
              <CardDescription className="text-destructive">{errorMessage}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {userExists ? (
                <Button asChild className="w-full">
                  <Link to="/auth">Sign In to Your Account</Link>
                </Button>
              ) : (
                <Button asChild variant="outline" className="w-full">
                  <Link to="/">Return to Homepage</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Signup Form */}
        {step === "signup" && pending && (
          <Card className="border-border/50 shadow-xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Gift className="h-6 w-6 text-primary" />
              </div>
              <CardTitle className="text-xl">Complete Your Account</CardTitle>
              <CardDescription>
                You're getting the <span className="font-semibold text-primary">{planDisplayName}</span> plan
                {pending.couponCode && (
                  <span className="block mt-1 text-xs text-green-600">
                    Discount applied: {pending.couponCode}
                  </span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={pending.email}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">This is the email from your payment</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create a password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">At least 6 characters</p>
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-muted-foreground">
                By continuing, you agree to our{" "}
                <Link to="/terms" className="underline hover:text-foreground">Terms</Link>
                {" "}and{" "}
                <Link to="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>
              </p>
            </CardContent>
          </Card>
        )}

        {/* Verification Step */}
        {step === "verify" && pending && (
          <Card className="border-border/50 shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-xl">Check Your Email</CardTitle>
              <CardDescription>
                We sent a 6-digit code to <span className="font-medium">{pending.email}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex justify-center">
                <InputOTP
                  value={otp}
                  onChange={(value) => setOtp(value)}
                  maxLength={6}
                  disabled={isVerifying}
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

              <Button
                onClick={handleVerify}
                className="w-full"
                disabled={otp.length !== 6 || isVerifying}
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify & Activate"
                )}
              </Button>

              <div className="text-center">
                <button
                  onClick={handleResendCode}
                  disabled={resendCooldown > 0}
                  className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success State */}
        {step === "success" && pending && (
          <Card className="border-green-500/30 shadow-xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-green-600">Welcome to Pittch!</CardTitle>
              <CardDescription className="text-base">
                Your <span className="font-semibold">{planDisplayName}</span> subscription is now active
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-muted-foreground">
                Redirecting you to complete your profile setup...
              </p>
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ClaimSubscription;
