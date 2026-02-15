import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Mail, Lock, User, Eye, EyeOff, ArrowLeft, Check, X, Palette, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import Logo from "@/components/Logo";
import { cn } from "@/lib/utils";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { captureUtmParams, persistUtmToProfile } from "@/lib/utm-tracking";

// Password requirements
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be less than 128 characters")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[!@#$%^&*(),.?":{}|<>\-_=+\[\]\\\/`~;']/, "Password must contain at least one special character");

const signupSchema = z.object({
  email: z.string().email("Please enter a valid email address").max(254, "Email must be less than 254 characters"),
  password: passwordSchema,
  fullName: z.string().min(2, "Name must be at least 2 characters").max(100, "Name must be less than 100 characters"),
});

// Generate a URL-friendly slug from name
const generateSlug = (name: string): string => {
  const baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
  const randomSuffix = Math.random().toString(36).substring(2, 6);
  return `${baseSlug}-${randomSuffix}`;
};

// Password strength indicator
const PasswordStrengthIndicator = ({ password }: { password: string }) => {
  const requirements = [
    { label: "8+ chars", met: password.length >= 8 },
    { label: "Lowercase", met: /[a-z]/.test(password) },
    { label: "Uppercase", met: /[A-Z]/.test(password) },
    { label: "Number", met: /[0-9]/.test(password) },
    { label: "Special", met: /[!@#$%^&*(),.?":{}|<>\-_=+\[\]\\\/`~;']/.test(password) },
  ];

  const metCount = requirements.filter((r) => r.met).length;
  const strength = metCount === 0 ? 0 : metCount <= 2 ? 1 : metCount <= 4 ? 2 : 3;
  const strengthLabels = ["", "Weak", "Medium", "Strong"];
  const strengthColors = ["", "bg-red-500", "bg-yellow-500", "bg-green-500"];

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="flex gap-1">
        {[1, 2, 3].map((level) => (
          <div
            key={level}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              strength >= level ? strengthColors[strength] : "bg-gray-200"
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">Password strength:</span>
        <span
          className={cn(
            "text-xs font-medium",
            strength === 1 && "text-red-600",
            strength === 2 && "text-yellow-600",
            strength === 3 && "text-green-600"
          )}
        >
          {strengthLabels[strength]}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {requirements.map((req) => (
          <div
            key={req.label}
            className={cn(
              "flex items-center gap-0.5 text-[10px] py-0.5 px-1 rounded",
              req.met ? "text-green-700 bg-green-50" : "text-gray-500 bg-gray-50"
            )}
          >
            {req.met ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
            <span className="truncate">{req.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const PortfolioSignup = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const navigate = useNavigate();

  // Capture UTM params on page load
  useEffect(() => {
    captureUtmParams();
  }, []);

  const validateForm = (): boolean => {
    setErrors({});
    
    if (mode === "login") {
      if (!email) {
        setErrors({ email: "Email is required" });
        return false;
      }
      if (!password) {
        setErrors({ password: "Password is required" });
        return false;
      }
      return true;
    }

    const result = signupSchema.safeParse({ email, password, fullName });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as string;
        fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      return false;
    }
    return true;
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/portfolio/edit?portfolio_signup=true`,
        },
      });
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message);
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    try {
      if (mode === "login") {
        // Login flow
        const { data: loginData, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;

        // Check if user already has a portfolio
        const { data: existingPortfolio } = await supabase
          .from("creator_portfolios")
          .select("id")
          .eq("user_id", loginData.user.id)
          .maybeSingle();

        if (existingPortfolio) {
          navigate("/portfolio/edit");
        } else {
          // Create portfolio for existing user
          const slug = generateSlug(loginData.user.user_metadata?.full_name || "creator");
          await supabase.from("creator_portfolios").insert({
            user_id: loginData.user.id,
            slug,
            display_name: loginData.user.user_metadata?.full_name || "Creator",
            email: loginData.user.email,
          });
          navigate("/portfolio/edit");
        }
        toast.success("Welcome back!");
      } else {
        // Signup flow - send verification email
        const { error: sendError } = await supabase.functions.invoke("send-auth-email", {
          body: { email, type: "signup", fullName },
        });

        if (sendError) throw sendError;

        // Store signup data for after verification
        sessionStorage.setItem("portfolio_signup_data", JSON.stringify({ email, password, fullName }));
        
        setPendingVerification(true);
        setResendCooldown(60);
        toast.success("Verification code sent to your email!");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle verification code submission
  const handleVerifyCode = async () => {
    if (verificationCode.length !== 6) {
      toast.error("Please enter the 6-digit code");
      return;
    }

    setVerifying(true);
    try {
      // Verify the code
      const { data: verifyData, error: verifyError } = await supabase.functions.invoke("verify-email-token", {
        body: { email, code: verificationCode },
      });

      if (verifyError || !verifyData?.success) {
        throw new Error(verifyData?.error || "Invalid or expired code");
      }

      // Get stored signup data
      const signupDataStr = sessionStorage.getItem("portfolio_signup_data");
      if (!signupDataStr) {
        throw new Error("Session expired. Please start over.");
      }
      const signupData = JSON.parse(signupDataStr);

      // Now create the actual account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: signupData.email,
        password: signupData.password,
        options: {
          data: {
            full_name: signupData.fullName,
            user_type: "portfolio_only",
          },
        },
      });

      if (authError) throw authError;

      if (authData.user) {
        // Update profile to mark as portfolio_only
        await supabase
          .from("profiles")
          .update({ 
            user_type: "portfolio_only",
            full_name: signupData.fullName,
            email: signupData.email,
            onboarding_completed: true
          })
          .eq("id", authData.user.id);

        // Update subscription to portfolio_only access
        await supabase
          .from("subscriptions")
          .update({ access_status: "portfolio_only" })
          .eq("user_id", authData.user.id);

        // Create the portfolio
        const slug = generateSlug(signupData.fullName);
        await supabase.from("creator_portfolios").insert({
          user_id: authData.user.id,
          slug,
          display_name: signupData.fullName,
          email: signupData.email,
        });

        // Persist UTM tracking data to profile
        persistUtmToProfile(authData.user.id).catch(err => 
          console.warn("Failed to persist UTM data:", err)
        );

        sessionStorage.removeItem("portfolio_signup_data");
        toast.success("Email verified! Welcome to Pittch.");
        navigate("/portfolio/edit");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setVerifying(false);
    }
  };

  // Handle resend verification
  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    
    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("send-auth-email", {
        body: { email, type: "signup", fullName },
      });
      if (error) throw error;
      
      setResendCooldown(60);
      toast.success("New code sent!");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setInterval(() => {
        setResendCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [resendCooldown]);

  // Email verification pending screen
  if (pendingVerification) {
    return (
      <div className="min-h-screen bg-[#FAF6F3] flex flex-col relative">
        {/* Header Image with Gradient Fade */}
        <div className="absolute inset-x-0 top-0 h-[50vh] md:h-[60vh] z-0">
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: 'url(/images/portfolio-signup-header.jpg)' }}
          />
          <div 
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(to bottom, transparent 0%, transparent 40%, #FAF6F3 100%)'
            }}
          />
        </div>

        <div className="relative z-10 flex flex-col min-h-screen">
          <header className="p-4 sm:p-6">
            <div className="container mx-auto flex items-center justify-between">
              <Link to="/" className="flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded-full px-3 py-1.5">
                <ArrowLeft className="h-4 w-4" />
                <Logo size="sm" />
              </Link>
            </div>
          </header>

          <main className="flex-1 flex items-center justify-center px-4 py-8">
            <div className="w-full max-w-md">
              <Card className="p-6 sm:p-8 shadow-lg border-0 bg-white/95 backdrop-blur-sm text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Mail className="h-8 w-8 text-primary" />
                </div>
                
                <h2 className="text-2xl font-bold text-foreground mb-2">Check Your Email</h2>
                <p className="text-muted-foreground mb-6">
                  We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>
                </p>

                <div className="flex justify-center mb-6">
                  <InputOTP
                    value={verificationCode}
                    onChange={setVerificationCode}
                    maxLength={6}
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
                  onClick={handleVerifyCode} 
                  className="w-full mb-4"
                  disabled={verifying || verificationCode.length !== 6}
                >
                  {verifying ? (
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Verify & Create Account
                    </>
                  )}
                </Button>

                <div className="text-sm text-muted-foreground">
                  Didn't receive the code?{" "}
                  {resendCooldown > 0 ? (
                    <span>Resend in {resendCooldown}s</span>
                  ) : (
                    <button
                      onClick={handleResendCode}
                      disabled={loading}
                      className="text-primary hover:underline font-medium"
                    >
                      Resend code
                    </button>
                  )}
                </div>

                <button
                  onClick={() => setPendingVerification(false)}
                  className="mt-4 text-sm text-muted-foreground hover:text-foreground"
                >
                  ← Back to signup
                </button>
              </Card>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F3] flex flex-col relative">
      {/* Header Image with Gradient Fade */}
      <div className="absolute inset-x-0 top-0 h-[50vh] md:h-[60vh] z-0">
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: 'url(/images/portfolio-signup-header.jpg)' }}
        />
        <div 
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(to bottom, transparent 0%, transparent 40%, #FAF6F3 100%)'
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Header */}
        <header className="p-4 sm:p-6">
          <div className="container mx-auto flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded-full px-3 py-1.5">
              <ArrowLeft className="h-4 w-4" />
              <Logo size="sm" />
            </Link>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-md">
            {/* Hero text */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded-full px-4 py-2 mb-4 shadow-sm">
                <Palette className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">100% Free Forever</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-3">
                Build Your UGC Portfolio
              </h1>
            <p className="text-foreground">
              Create a stunning portfolio in minutes. Share it with brands.
            </p>
            </div>

            {/* Auth card */}
            <Card className="p-6 sm:p-8 shadow-lg border-0 bg-white/95 backdrop-blur-sm">
              {/* Mode toggle */}
              <div className="flex gap-2 mb-6">
                <button
                  onClick={() => setMode("signup")}
                  className={cn(
                    "flex-1 py-2 rounded-lg font-medium text-sm transition-colors",
                    mode === "signup"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  )}
                >
                  Sign Up
                </button>
                <button
                  onClick={() => setMode("login")}
                  className={cn(
                    "flex-1 py-2 rounded-lg font-medium text-sm transition-colors",
                    mode === "login"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  )}
                >
                  Login
                </button>
              </div>

              {/* Google OAuth */}
              <Button
                variant="outline"
                className="w-full mb-4"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
              >
                {googleLoading ? (
                  <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                ) : (
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24">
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
                )}
                Continue with Google
              </Button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-muted-foreground">Or continue with email</span>
                </div>
              </div>

              {/* Email form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="fullName"
                        type="text"
                        placeholder="Your name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className={cn("pl-10", errors.fullName && "border-destructive")}
                      />
                    </div>
                    {errors.fullName && <p className="text-xs text-destructive">{errors.fullName}</p>}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={cn("pl-10", errors.email && "border-destructive")}
                    />
                  </div>
                  {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={cn("pl-10 pr-10", errors.password && "border-destructive")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                  {mode === "signup" && <PasswordStrengthIndicator password={password} />}
                </div>

                <Button type="submit" className="w-full" disabled={loading || googleLoading}>
                  {loading ? (
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : mode === "signup" ? (
                    "Create Account"
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>

              <p className="text-xs text-center text-muted-foreground mt-4">
                By continuing, you agree to our{" "}
                <Link to="/terms" className="underline hover:text-foreground">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link to="/privacy" className="underline hover:text-foreground">
                  Privacy Policy
                </Link>
              </p>
            </Card>

            {/* Benefits */}
            <div className="mt-8 text-center">
              <p className="text-sm text-muted-foreground mb-4">What you'll get:</p>
              <div className="flex flex-wrap justify-center gap-3">
                {["Get Discovered by Brands", "Customizable Templates", "Shareable Custom Link", "Advanced Analytics"].map((benefit) => (
                  <div
                    key={benefit}
                    className="flex items-center gap-1.5 bg-white/60 backdrop-blur-sm rounded-full px-3 py-1.5 text-sm"
                  >
                    <Check className="h-3.5 w-3.5 text-green-600" />
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PortfolioSignup;
