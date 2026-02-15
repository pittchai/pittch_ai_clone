import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Mail, Lock, User, ShieldCheck, ArrowLeft, Check, X, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import Logo from "@/components/Logo";
import { EmailPendingScreen } from "@/components/auth/EmailPendingScreen";
import { cn } from "@/lib/utils";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { trackPartneroSignup } from "@/lib/partnero";
import { captureUtmParams } from "@/lib/utm-tracking";

// Strong password requirements: 8+ chars, lowercase, uppercase, number, special char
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

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

// Password strength indicator component
const PasswordStrengthIndicator = ({ password }: { password: string }) => {
  const requirements = useMemo(
    () => [
      { label: "8+ characters", met: password.length >= 8 },
      { label: "Lowercase", met: /[a-z]/.test(password) },
      { label: "Uppercase", met: /[A-Z]/.test(password) },
      { label: "Number", met: /[0-9]/.test(password) },
      { label: "Special char", met: /[!@#$%^&*(),.?":{}|<>\-_=+\[\]\\\/`~;']/.test(password) },
    ],
    [password],
  );

  const metCount = requirements.filter((r) => r.met).length;
  const strength = metCount === 0 ? 0 : metCount <= 2 ? 1 : metCount <= 4 ? 2 : 3;
  const strengthLabels = ["", "Weak", "Medium", "Strong"];
  const strengthColors = ["", "bg-red-500", "bg-yellow-500", "bg-green-500"];

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      {/* Strength bar */}
      <div className="flex gap-1">
        {[1, 2, 3].map((level) => (
          <div
            key={level}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              strength >= level ? strengthColors[strength] : "bg-gray-200",
            )}
          />
        ))}
      </div>

      {/* Strength label - visible on mobile */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">Password strength:</span>
        <span
          className={cn(
            "text-xs font-medium",
            strength === 1 && "text-red-600",
            strength === 2 && "text-yellow-600",
            strength === 3 && "text-green-600",
          )}
        >
          {strengthLabels[strength]}
        </span>
      </div>

      {/* Requirements checklist - collapsible on mobile */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 sm:gap-1.5">
        {requirements.map((req) => (
          <div
            key={req.label}
            className={cn(
              "flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs py-0.5 sm:py-1 px-1 sm:px-1.5 rounded",
              req.met ? "text-green-700 bg-green-50" : "text-gray-500 bg-gray-50",
            )}
          >
            {req.met ? (
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 flex-shrink-0" />
            ) : (
              <X className="h-2.5 w-2.5 sm:h-3 sm:w-3 flex-shrink-0" />
            )}
            <span className="truncate">{req.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

type AuthMode = "login" | "signup" | "forgot-password";
type ResetStep = "email" | "verify" | "new-password";

const Auth = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = (searchParams.get("mode") as AuthMode) || "login";
  const redirectPath = searchParams.get("redirect"); // Capture redirect for starter-onboarding flow
  
  // Check URL params and sessionStorage for pending verification state
  const initialPendingEmail = searchParams.get("pendingEmail") || sessionStorage.getItem("pendingVerificationEmail") || "";
  const initialEmailPending = !!initialPendingEmail;
  
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Password reset state
  const [resetStep, setResetStep] = useState<ResetStep>("email");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  // Email verification pending state (for signup) - initialized from URL/sessionStorage
  const [emailPending, setEmailPending] = useState(initialEmailPending);
  const [pendingEmail, setPendingEmail] = useState(initialPendingEmail);

  // Password visibility states
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const navigate = useNavigate();
  
  // Use ref to track emailPending to avoid stale closure issues in auth callbacks
  const emailPendingRef = useRef(initialEmailPending);
  
  // Capture UTM params on mount for attribution tracking
  useEffect(() => {
    captureUtmParams();
  }, []);

  // Keep ref in sync with state and persist to sessionStorage
  useEffect(() => {
    emailPendingRef.current = emailPending;
    if (emailPending && pendingEmail) {
      sessionStorage.setItem("pendingVerificationEmail", pendingEmail);
    } else {
      sessionStorage.removeItem("pendingVerificationEmail");
    }
  }, [emailPending, pendingEmail]);

  const isLogin = mode === "login";
  const isSignup = mode === "signup";
  const isForgotPassword = mode === "forgot-password";

  useEffect(() => {
    // Set up auth state listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("Auth event:", event, "Email pending:", emailPendingRef.current);
      
      // Skip redirect logic during signup - use ref for current value
      if (emailPendingRef.current) {
        return;
      }

      if (session) {
        // Check if email is confirmed before redirecting
        const isEmailConfirmed = session.user.email_confirmed_at !== null;
        
        if (isEmailConfirmed) {
          // Defer the profile and subscription check to avoid deadlock
          setTimeout(async () => {
            // First check if onboarding is completed
            const { data: profile } = await supabase
              .from("profiles")
              .select("onboarding_completed")
              .eq("id", session.user.id)
              .maybeSingle();

            if (!profile?.onboarding_completed) {
              // Check if redirect is to starter-onboarding - honor that path
              if (redirectPath?.startsWith('/starter-onboarding')) {
                navigate(redirectPath);
                return;
              }
              navigate("/onboarding");
              return;
            }

          // Then check subscription status - verify with Stripe if DB shows no access
          const { data: subData } = await supabase
            .from("subscriptions")
            .select("access_status")
            .eq("user_id", session.user.id)
            .single();
          
          // Also get profile to check signup_source
          const { data: profileData } = await supabase
            .from("profiles")
            .select("signup_source")
            .eq("id", session.user.id)
            .single();
          
          const isGetStartedUser = profileData?.signup_source === "get_started";

          const accessStatus = subData?.access_status;
          if (accessStatus === "active" || accessStatus === "trial") {
            navigate(redirectPath || "/brands");
          } else {
            // DB shows no active access - verify with Stripe before signing out
            console.log('[Auth] DB shows no access, verifying with Stripe...');
            const { data: stripeData } = await supabase.functions.invoke('check-subscription', {
              headers: { Authorization: `Bearer ${session.access_token}` }
            });
            if (stripeData?.subscribed) {
              console.log('[Auth] Stripe confirms active subscription, redirecting to brands');
              navigate(redirectPath || "/brands");
            } else {
              // No active subscription - redirect to subscribe (keep session)
              console.log('[Auth] No active subscription, redirecting to subscribe');
              toast.info("Please subscribe to access the platform.");
              navigate("/subscribe", { replace: true });
            }
          }
          }, 0);
        }
      }
    });

    // Check for existing session on mount
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      // Use ref for current value
      if (session && !emailPendingRef.current) {
        const isEmailConfirmed = session.user.email_confirmed_at !== null;
        
        if (isEmailConfirmed) {
          // First check if onboarding is completed
          const { data: profile } = await supabase
              .from("profiles")
              .select("onboarding_completed, signup_source")
              .eq("id", session.user.id)
              .maybeSingle();

          if (!profile?.onboarding_completed) {
            // Check if redirect is to starter-onboarding - honor that path
            if (redirectPath?.startsWith('/starter-onboarding')) {
              navigate(redirectPath);
              return;
            }
            navigate("/onboarding");
            return;
          }

          // Then check subscription status - verify with Stripe if DB shows no access
          const { data: subData } = await supabase
            .from("subscriptions")
            .select("access_status")
            .eq("user_id", session.user.id)
            .single();
          
          // Also get profile to check signup_source (reuse profile check from above)
          const isGetStartedUser = profile?.signup_source === "get_started";

          const accessStatus = subData?.access_status;
          if (accessStatus === "active" || accessStatus === "trial") {
            navigate(redirectPath || "/brands");
          } else {
            // DB shows no active access - verify with Stripe before signing out
            console.log('[Auth] DB shows no access (session check), verifying with Stripe...');
            const { data: stripeData } = await supabase.functions.invoke('check-subscription', {
              headers: { Authorization: `Bearer ${session.access_token}` }
            });
            if (stripeData?.subscribed) {
              console.log('[Auth] Stripe confirms active subscription, redirecting to brands');
              navigate(redirectPath || "/brands");
            } else {
              // No active subscription - redirect to subscribe (keep session)
              console.log('[Auth] No active subscription (session check), redirecting to subscribe');
              toast.info("Please subscribe to access the platform.");
              navigate("/subscribe", { replace: true });
            }
          }
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, redirectPath]); // Include redirectPath for starter-onboarding flow

  const validateForm = (): boolean => {
    setErrors({});

    if (isForgotPassword) {
      const emailResult = z.string().email("Please enter a valid email address").safeParse(email);
      if (!emailResult.success) {
        setErrors({ email: emailResult.error.errors[0].message });
        return false;
      }
      return true;
    }

    const schema = isLogin ? loginSchema : signupSchema;
    const data = isLogin ? { email, password } : { email, password, fullName };

    const result = schema.safeParse(data);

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

  // Check rate limit before auth attempts
  const checkRateLimit = async (
    attemptType: "login" | "signup" | "password_reset",
  ): Promise<{ allowed: boolean; message?: string }> => {
    try {
      const timeoutId = setTimeout(() => {
        console.warn("Rate limit check timed out, allowing request");
      }, 3000);

      const { data, error } = await Promise.race([
        supabase.functions.invoke("check-auth-rate-limit", {
          body: { identifier: email, attemptType, action: "check" },
        }),
        new Promise<{ data: { allowed: boolean }; error: null }>((resolve) => {
          setTimeout(() => {
            clearTimeout(timeoutId);
            resolve({ data: { allowed: true }, error: null });
          }, 3000);
        }),
      ]);

      clearTimeout(timeoutId);

      if (error) {
        console.error("Rate limit check error:", error);
        return { allowed: true };
      }

      if (!data?.allowed) {
        return { allowed: false, message: data?.message || "Too many attempts. Please try again later." };
      }

      return { allowed: true };
    } catch (error) {
      console.error("Error checking rate limit:", error);
      return { allowed: true };
    }
  };

  // Increment rate limit counter after failed attempt
  const incrementRateLimit = async (attemptType: "login" | "signup" | "password_reset"): Promise<void> => {
    try {
      const { data } = await supabase.functions.invoke("check-auth-rate-limit", {
        body: { identifier: email, attemptType, action: "increment" },
      });

      if (data?.remainingAttempts !== undefined && data.remainingAttempts <= 2 && data.remainingAttempts > 0) {
        toast.warning(
          `${data.remainingAttempts} attempt${data.remainingAttempts > 1 ? "s" : ""} remaining before temporary lockout.`,
        );
      }
    } catch (error) {
      console.error("Error incrementing rate limit:", error);
    }
  };

  const sendVerificationEmail = async (userEmail: string, type: "signup" | "recovery" = "signup"): Promise<boolean> => {
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email", {
        body: { 
          email: userEmail, 
          type,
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

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      const rateLimitCheck = await checkRateLimit("password_reset");
      if (!rateLimitCheck.allowed) {
        toast.error(rateLimitCheck.message || "Too many attempts. Please try again later.");
        setLoading(false);
        return;
      }

      const emailSentSuccess = await sendVerificationEmail(email, "recovery");
      if (emailSentSuccess) {
        setResetStep("verify");
        toast.success("Check your email for the verification code.");
      } else {
        await incrementRateLimit("password_reset");
        toast.error("Failed to send reset code. Please try again.");
      }
    } catch (error: any) {
      await incrementRateLimit("password_reset");
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyResetCode = async () => {
    if (otpCode.length !== 6) {
      toast.error("Please enter the 6-digit code");
      return;
    }

    setVerifyingOtp(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email?action=verify", {
        body: { email, code: otpCode, type: "recovery" },
      });

      if (error) throw error;

      if (data?.valid) {
        setResetStep("new-password");
        toast.success("Code verified! Enter your new password.");
      } else {
        toast.error(data?.error || "Invalid or expired code. Please try again.");
        setOtpCode("");
      }
    } catch (error: any) {
      toast.error(error.message || "Invalid verification code. Please try again.");
      setOtpCode("");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const passwordResult = passwordSchema.safeParse(newPassword);
    if (!passwordResult.success) {
      setErrors({ newPassword: passwordResult.error.errors[0].message });
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrors({ confirmPassword: "Passwords do not match" });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email?action=reset-password", {
        body: { email, code: otpCode, newPassword },
      });

      if (error) throw error;

      if (data?.success) {
        toast.success("Password reset successfully! Please sign in with your new password.");
        setMode("login");
        setResetStep("email");
        setEmail("");
        setOtpCode("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast.error(data?.error || "Failed to reset password. Please try again.");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { data: loginData, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          incrementRateLimit("login").catch((err) => console.error("Failed to increment rate limit:", err));
          throw error;
        }
        // Check subscription status and onboarding to determine redirect
        if (loginData.session) {
          // First check if onboarding is completed
          const { data: profile } = await supabase
            .from("profiles")
            .select("onboarding_completed")
            .eq("id", loginData.session.user.id)
            .maybeSingle();

          if (!profile?.onboarding_completed) {
            // Check if redirect is to starter-onboarding - honor that path
            if (redirectPath?.startsWith('/starter-onboarding')) {
              navigate(redirectPath);
              return;
            }
            toast.success("Welcome back!");
            navigate("/onboarding");
            return;
          }

          // Then check subscription status
          const { data: subData, error: subError } = await supabase
            .from("subscriptions")
            .select("access_status")
            .eq("user_id", loginData.session.user.id)
            .maybeSingle();

          let isActive = false;
          const accessStatus = subData?.access_status;

          if (subError) {
            console.error("Error checking subscription:", subError);
          }

          if (accessStatus === "active" || accessStatus === "trial") {
            isActive = true;
          } else {
            // DB shows no active access - verify with Stripe before deciding
            console.log('[Auth] Login: DB shows no access, verifying with Stripe...');
            const { data: stripeData } = await supabase.functions.invoke('check-subscription', {
              headers: { Authorization: `Bearer ${loginData.session.access_token}` }
            });
            if (stripeData?.subscribed) {
              console.log('[Auth] Stripe confirms active subscription');
              isActive = true;
            }
          }

          if (isActive) {
            toast.success("Welcome back!");
            navigate(redirectPath || "/brands");
          } else {
            // No active subscription - redirect to subscribe (keep session)
            console.log('[Auth] No active subscription, redirecting to subscribe');
            toast.info("Please subscribe to access the platform.");
            navigate("/subscribe", { replace: true });
          }
        }
      } else {
        // Signup - create account with email verification
        const rateLimitCheck = await checkRateLimit("signup");
        if (!rateLimitCheck.allowed) {
          toast.error(rateLimitCheck.message || "Too many attempts. Please try again later.");
          setLoading(false);
          return;
        }

        // Set pending state BEFORE signup to prevent auth state change interference
        const signupEmail = email;
        setPendingEmail(signupEmail);
        setEmailPending(true);

        const { data: signupData, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });
        
        if (error) {
          // Reset pending state on error
          setEmailPending(false);
          setPendingEmail("");
          incrementRateLimit("signup").catch((err) => console.error("Failed to increment rate limit:", err));
          throw error;
        }

        // Send custom verification email
        const emailSent = await sendVerificationEmail(signupEmail, "signup");
        if (!emailSent) {
          console.warn("Failed to send custom verification email, but account was created");
        }

        // UTM persistence is now handled reliably in onboarding flows
        // via the edge function which uses service role to bypass RLS
        // No need to attempt here where auth session may not be ready

        // Track signup for Partnero affiliate program
        trackPartneroSignup(signupEmail, fullName);
        // No toast - the EmailPendingScreen shows the message
      }
    } catch (error: any) {
      if (error.message.includes("User already registered")) {
        toast.error("This email is already registered. Please sign in instead.");
      } else {
        toast.error(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendResetCode = async () => {
    setLoading(true);
    try {
      const emailSentSuccess = await sendVerificationEmail(email, "recovery");
      if (emailSentSuccess) {
        toast.success("New verification code sent! Check your inbox.");
        setOtpCode("");
      } else {
        toast.error("Failed to send reset code. Please try again.");
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password flow
  if (isForgotPassword) {
    // Step 1: Enter email
    if (resetStep === "email") {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
          <Card className="w-full max-w-md p-6 sm:p-8 bg-white rounded-2xl shadow-lg border-0">
            <div className="flex items-center justify-center mb-6">
              <Link to="/">
                <Logo size="lg" />
              </Link>
            </div>

            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Reset your password</h1>
              <p className="text-gray-500 text-sm">Enter your email and we'll send you a verification code</p>
            </div>

            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-gray-700 text-sm font-medium text-center block">
                  Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={cn(
                      "pl-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                      errors.email && "border-red-500",
                    )}
                  />
                </div>
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
              </div>

              <Button
                type="submit"
                className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-lg min-h-[48px] h-12 sm:h-11 font-medium"
                disabled={loading}
              >
                {loading ? "Sending..." : "Send verification code"}
              </Button>
            </form>

            <div className="mt-6 flex items-center justify-center">
              <button
                onClick={() => {
                  setMode("login");
                  setErrors({});
                }}
                className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 min-h-[44px]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </button>
            </div>
          </Card>
        </div>
      );
    }

    // Step 2: Verify code
    if (resetStep === "verify") {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
          <Card className="w-full max-w-md p-6 sm:p-8 bg-white rounded-2xl shadow-lg border-0 text-center">
            <div className="flex items-center justify-center mb-6">
              <Link to="/">
                <Logo size="lg" />
              </Link>
            </div>

            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <ShieldCheck className="w-8 h-8 text-blue-600" />
            </div>

            <h1 className="text-2xl font-bold text-gray-900 mb-2">Enter verification code</h1>
            <p className="text-gray-500 mb-2">We've sent a verification code to</p>
            <p className="font-medium text-gray-700 mb-6">{email}</p>

            <div className="flex justify-center mb-6">
              <InputOTP maxLength={6} value={otpCode} onChange={(value) => setOtpCode(value)}>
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

            <div className="space-y-3">
              <Button
                onClick={handleVerifyResetCode}
                className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-lg min-h-[48px] h-12 sm:h-11 font-medium"
                disabled={verifyingOtp || otpCode.length !== 6}
              >
                {verifyingOtp ? "Verifying..." : "Verify Code"}
              </Button>

              <Button
                onClick={handleResendResetCode}
                variant="outline"
                className="w-full rounded-lg min-h-[48px] h-12 sm:h-11"
                disabled={loading}
              >
                {loading ? "Sending..." : "Resend code"}
              </Button>

              <button
                onClick={() => {
                  setResetStep("email");
                  setOtpCode("");
                }}
                className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mx-auto min-h-[44px]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to email
              </button>
            </div>
          </Card>
        </div>
      );
    }

    // Step 3: Set new password
    if (resetStep === "new-password") {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
          <Card className="w-full max-w-md p-6 sm:p-8 bg-white rounded-2xl shadow-lg border-0">
            <div className="flex items-center justify-center mb-6">
              <Link to="/">
                <Logo size="lg" />
              </Link>
            </div>

            <div className="text-center mb-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Set new password</h1>
              <p className="text-gray-500 text-sm">Create a strong password for your account</p>
            </div>

            <form onSubmit={handleSetNewPassword} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="newPassword" className="text-gray-700 text-sm font-medium">
                  New Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="newPassword"
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className={cn(
                      "pl-10 pr-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                      errors.newPassword && "border-red-500",
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.newPassword && <p className="text-red-500 text-xs mt-1">{errors.newPassword}</p>}
                <PasswordStrengthIndicator password={newPassword} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-gray-700 text-sm font-medium">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className={cn(
                      "pl-10 pr-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                      errors.confirmPassword && "border-red-500",
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>}
              </div>

              <Button
                type="submit"
                className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-lg min-h-[48px] h-12 sm:h-11 font-medium"
                disabled={loading}
              >
                {loading ? "Resetting..." : "Reset password"}
              </Button>
            </form>
          </Card>
        </div>
      );
    }
  }

  // Email verification pending screen (after signup)
  if (emailPending) {
    return (
      <EmailPendingScreen
        pendingEmail={pendingEmail}
        onBackToSignIn={() => {
          setEmailPending(false);
          setPendingEmail("");
          sessionStorage.removeItem("pendingVerificationEmail");
          setMode("login");
        }}
        onVerificationSuccess={() => {
          // Clear verification state and show login form
          setEmailPending(false);
          setPendingEmail("");
          setMode("login");
          // Clear form fields for fresh login
          setEmail("");
          setPassword("");
        }}
      />
    );
  }

  // Main Auth form (Login/Signup)
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FDF8F3] px-4 py-8">
      <Card className="w-full max-w-md p-6 sm:p-8 bg-white rounded-2xl shadow-lg border-0">
        <div className="flex items-center justify-center mb-6">
          <Link to="/">
            <Logo size="lg" />
          </Link>
        </div>

        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="text-gray-500 text-sm">
            {isLogin ? "Sign in to continue to Pittch" : "Start landing more brand deals today"}
          </p>
        </div>

        <form onSubmit={handleAuth} className="space-y-5">
          {isSignup && (
            <div className="space-y-2">
              <Label htmlFor="fullName" className="text-gray-700 text-sm font-medium">
                Full Name
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className={cn(
                    "pl-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                    errors.fullName && "border-red-500",
                  )}
                />
              </div>
              {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName}</p>}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-gray-700 text-sm font-medium">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={cn(
                  "pl-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                  errors.email && "border-red-500",
                )}
              />
            </div>
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-gray-700 text-sm font-medium">
                Password
              </Label>
              {isLogin && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot-password");
                    setErrors({});
                  }}
                  className="text-xs text-primary hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={cn(
                  "pl-10 pr-10 bg-gray-50 border-gray-200 rounded-lg min-h-[44px] h-12 sm:h-11",
                  errors.password && "border-red-500",
                )}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            {isSignup && <PasswordStrengthIndicator password={password} />}
          </div>

          <Button
            type="submit"
            className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-lg min-h-[48px] h-12 sm:h-11 font-medium"
            disabled={loading || googleLoading}
          >
            {loading ? "Please wait..." : isLogin ? "Sign in" : "Create account"}
          </Button>
        </form>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-gray-500">or continue with</span>
          </div>
        </div>

        {/* Google OAuth Button */}
        <Button
          type="button"
          variant="outline"
          className="w-full rounded-lg min-h-[48px] h-12 sm:h-11 font-medium border-gray-200 hover:bg-gray-50"
          disabled={loading || googleLoading}
          onClick={async () => {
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
              toast.error(error.message || "Failed to sign in with Google");
            } finally {
              setGoogleLoading(false);
            }
          }}
        >
          {googleLoading ? (
            "Connecting..."
          ) : (
            <>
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
              Continue with Google
            </>
          )}
        </Button>

        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setMode(isLogin ? "signup" : "login");
                setErrors({});
              }}
              className="text-primary font-medium hover:underline"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>
      </Card>
    </div>
  );
};

export default Auth;
