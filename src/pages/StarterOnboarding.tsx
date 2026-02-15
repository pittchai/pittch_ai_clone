import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowLeft, ShieldCheck, Clock, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import Logo from "@/components/Logo";
import { OnboardingProgress } from "@/components/onboarding/OnboardingProgress";
import { AccountCreationScreen } from "@/components/onboarding/AccountCreationScreen";
import { AboutYourselfScreen } from "@/components/onboarding/AboutYourselfScreen";
import { NicheAudienceScreen } from "@/components/onboarding/NicheAudienceScreen";
import { QuestionCard } from "@/components/onboarding/QuestionCard";
import { SetupPreview } from "@/components/onboarding/SetupPreview";
import { Card } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { ExitIntentModal } from "@/components/onboarding/ExitIntentModal";
import { captureUtmParams, persistUtmToProfile } from "@/lib/utm-tracking";

const TOTAL_STEPS = 8;

const questions = [
  {
    id: "ugc_experience_level",
    prompt: "Where are you right now with UGC?",
    options: [
      { value: "never_landed", label: "I've never landed a paid UGC deal" },
      { value: "1_to_3_deals", label: "I've landed 1–3 deals" },
      { value: "inconsistent", label: "I land deals inconsistently" },
      { value: "main_income", label: "UGC is already my main income" },
    ],
  },
  {
    id: "ugc_revenue_goal",
    prompt: "What do you want to earn from UGC in the next 90 days?",
    options: [
      { value: "1000_3000", label: "$1,000–$3,000" },
      { value: "3000_10000", label: "$3,000–$10,000" },
      { value: "10000_20000", label: "$10,000–$20,000" },
      { value: "20000_plus", label: "$20,000+" },
    ],
  },
  {
    id: "ugc_blocker",
    prompt: "What's holding you back right now?",
    options: [
      { value: "dont_know_brands", label: "I don't know which brands to contact" },
      { value: "hate_emails", label: "I hate writing pitch emails" },
      { value: "no_replies", label: "I don't get replies" },
      { value: "pricing", label: "I don't know how much to charge" },
      { value: "no_tracking", label: "I don't track my outreach" },
    ],
  },
  {
    id: "ugc_pitch_method",
    prompt: "How do you currently pitch brands?",
    options: [
      { value: "cold_email", label: "Cold email manually" },
      { value: "instagram_dms", label: "Instagram DMs" },
      { value: "creator_platforms", label: "Creator platforms" },
      { value: "dont_pitch", label: "I don't pitch yet" },
    ],
  },
];

interface OnboardingData {
  full_name: string;
  gender: string;
  creator_type: string;
  categories: string[];
  follower_count: string;
  ugc_experience_level: string;
  ugc_revenue_goal: string;
  ugc_blocker: string;
  ugc_pitch_method: string;
}

const StarterOnboarding = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedPlan = searchParams.get('plan') || 'starter_growth';
  
  const [step, setStep] = useState(1);
  const [userName, setUserName] = useState<string>("");
  const [googleUserName, setGoogleUserName] = useState<string>("");
  const [showExitModal, setShowExitModal] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const [onboardingData, setOnboardingData] = useState<OnboardingData>({
    full_name: "",
    gender: "",
    creator_type: "",
    categories: [],
    follower_count: "",
    ugc_experience_level: "",
    ugc_revenue_goal: "",
    ugc_blocker: "",
    ugc_pitch_method: "",
  });
  
  // Email verification state for returning users with unverified emails
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [canResend, setCanResend] = useState(true);

  const COOLDOWN_SECONDS = 60;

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

  // Capture UTM params on mount for attribution tracking
  useEffect(() => {
    captureUtmParams();
  }, []);

  // Check if user is already authenticated and load saved progress
  useEffect(() => {
    const checkSessionAndLoadProgress = async () => {
      setIsCheckingSession(true);
      
      // Check for fresh start parameter - sign out any existing session first
      const urlParams = new URLSearchParams(window.location.search);
      const freshStart = urlParams.get('fresh') === 'true';
      const plan = urlParams.get('plan') || 'starter_growth';
      
      if (freshStart) {
        // Clear any stale session for a fresh onboarding experience
        await supabase.auth.signOut();
        // Clean up the URL to remove the fresh parameter but keep plan
        window.history.replaceState({}, '', `/starter-onboarding?plan=${plan}`);
        setIsCheckingSession(false);
        setStep(1); // Start at account creation
        return;
      }
      
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          setIsAuthenticated(true);
          
          // Check if user signed up with Google OAuth and extract name
          const provider = session.user.app_metadata?.provider;
          const userMeta = session.user.user_metadata;
          if (provider === "google" && userMeta?.full_name) {
            setGoogleUserName(userMeta.full_name);
          }
          
          // Check if email is verified
          const isEmailVerified = session.user.email_confirmed_at !== null;
          
          if (!isEmailVerified && session.user.email) {
            // User has account but unverified email - show verification screen
            setPendingVerificationEmail(session.user.email);
            setNeedsEmailVerification(true);
            setIsCheckingSession(false);
            return;
          }
          
          // Load saved onboarding progress from profile
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, gender, creator_type, categories, follower_count, onboarding_step, onboarding_completed, ugc_experience_level, ugc_revenue_goal, ugc_blocker, ugc_pitch_method, signup_source")
            .eq("id", session.user.id)
            .maybeSingle();
          
          if (profile) {
            // CRITICAL: Ensure signup_source is set for returning /get-started users
            // This catches users who may have been missed during initial signup
            if (!profile.signup_source) {
              console.log("Setting missing signup_source for returning get-started user");
              supabase
                .from("profiles")
                .update({ signup_source: "get_started" })
                .eq("id", session.user.id)
                .then(({ error }) => {
                  if (error) console.error("Failed to set signup_source:", error);
                });
            }
            
            // Set user name for personalization
            if (profile.full_name) {
              setUserName(profile.full_name.split(" ")[0]);
            }
            
            // If onboarding is complete, check subscription and redirect appropriately
            if (profile.onboarding_completed) {
              // Check subscription status
              const { data: sub } = await supabase
                .from("subscriptions")
                .select("access_status, plan")
                .eq("user_id", session.user.id)
                .maybeSingle();
              
              // Redirect to brands page regardless of plan (free users now have access)
              if (sub?.access_status === "active" || sub?.plan === "free") {
                navigate("/brands", { replace: true });
              } else {
                // No subscription at all - should not happen with new trigger, but fallback
                navigate("/brands", { replace: true });
              }
              return;
            }
            
            // Load saved data
            setOnboardingData({
              full_name: profile.full_name || "",
              gender: profile.gender || "",
              creator_type: profile.creator_type || "",
              categories: profile.categories || [],
              follower_count: profile.follower_count || "",
              ugc_experience_level: profile.ugc_experience_level || "",
              ugc_revenue_goal: profile.ugc_revenue_goal || "",
              ugc_blocker: profile.ugc_blocker || "",
              ugc_pitch_method: profile.ugc_pitch_method || "",
            });
            
            // Resume from saved step (minimum step 2 for authenticated users)
            const savedStep = profile.onboarding_step || 0;
            if (savedStep >= 2 && savedStep <= TOTAL_STEPS) {
              setStep(savedStep);
            } else {
              setStep(2); // Start at about yourself screen for returning authenticated users
            }
          } else {
            setStep(2);
          }
        }
        setIsCheckingSession(false);
      } catch (error) {
        console.error("Error checking session:", error);
        setIsCheckingSession(false);
      }
    };
    checkSessionAndLoadProgress();
  }, [navigate, selectedPlan]);

  // Exit intent handler
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (step >= 3 && step < TOTAL_STEPS) {
        e.preventDefault();
        e.returnValue = "";
        setShowExitModal(true);
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [step]);

  const handleAccountCreated = async () => {
    setIsAuthenticated(true);
    // Save initial step, mark signup source, and persist UTM data with fallback check
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        // Check if UTM data already saved to avoid overwriting
        const { data: profile } = await supabase
          .from("profiles")
          .select("landing_page")
          .eq("id", session.user.id)
          .maybeSingle();
        
        // Set signup_source immediately with error handling and retry logic
        const { error } = await supabase
          .from("profiles")
          .update({ onboarding_step: 2, signup_source: "get_started" })
          .eq("id", session.user.id);
        
        if (error) {
          console.error("Failed to set signup_source, retrying:", error);
          // Retry once after brief delay
          await new Promise(resolve => setTimeout(resolve, 500));
          const { error: retryError } = await supabase
            .from("profiles")
            .update({ signup_source: "get_started" })
            .eq("id", session.user.id);
          
          if (retryError) {
            console.error("Retry also failed for signup_source:", retryError);
          }
        }
        
        // Only persist if landing_page is not already set (fallback)
        if (!profile?.landing_page) {
          console.log("[UTM] No landing_page in profile, persisting UTM data as fallback");
          const result = await persistUtmToProfile(session.user.id);
          if (!result.success && result.error !== 'no_data') {
            console.warn("[UTM] Fallback persist failed:", result.error);
          }
        }
      }
    } catch (error) {
      console.error("Failed to save onboarding step:", error);
    }
    setStep(2);
  };

  const handleAboutYourselfComplete = async (data: { fullName: string; gender: string; creatorType: string }) => {
    const newData = {
      ...onboardingData,
      full_name: data.fullName,
      gender: data.gender,
      creator_type: data.creatorType,
    };
    setOnboardingData(newData);
    setUserName(data.fullName.split(" ")[0]);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from("profiles")
          .update({
            full_name: data.fullName,
            gender: data.gender,
            creator_type: data.creatorType,
            onboarding_step: 3,
          })
          .eq("id", session.user.id);
      }
    } catch (error) {
      console.error("Failed to save about yourself data:", error);
    }
    setStep(3);
  };

  const handleNicheAudienceComplete = async (data: { industries: string[]; followerCount: string }) => {
    const newData = {
      ...onboardingData,
      categories: data.industries,
      follower_count: data.followerCount,
    };
    setOnboardingData(newData);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from("profiles")
          .update({
            categories: data.industries,
            follower_count: data.followerCount,
            onboarding_step: 4,
          })
          .eq("id", session.user.id);
      }
    } catch (error) {
      console.error("Failed to save niche/audience data:", error);
    }
    setStep(4);
  };

  const handleQuestionSelect = async (questionId: string, value: string) => {
    const newData = { ...onboardingData, [questionId]: value };
    setOnboardingData(newData);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from("profiles")
          .update({ [questionId]: value, onboarding_step: step })
          .eq("id", session.user.id);
      }
    } catch (error) {
      console.error("Failed to save onboarding data:", error);
    }

    setTimeout(() => setStep(step + 1), 300);
  };

  // Activate free plan for get-started users and drop them into dashboard
  const handleSetupComplete = useCallback(async () => {
    setIsProcessingCheckout(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        toast.error("Session expired. Please log in again.");
        navigate("/auth");
        return;
      }
      
      // Mark onboarding as complete AND ensure signup_source is set (final fallback)
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ 
          onboarding_completed: true, 
          onboarding_step: TOTAL_STEPS,
          signup_source: "get_started" // Ensure this is always set for get-started flow
        })
        .eq("id", session.user.id);
      
      if (profileError) {
        console.error("Failed to update profile:", profileError);
      }
      
      // Activate FREE plan for get-started users (10 AI credits, dashboard access)
      const { error: subError } = await supabase
        .from("subscriptions")
        .update({
          plan: 'free',
          status: 'active',
          access_status: 'active',
          ai_credits_limit: 10,
          ai_credits_used: 0
        })
        .eq("user_id", session.user.id);
      
      if (subError) {
        console.error("Failed to activate free plan:", subError);
        // Still redirect - they can browse but may need manual fix
      }
      
      // Show success and redirect to dashboard
      toast.success("Welcome to Pittch! Explore brands and start pitching.");
      navigate("/brands", { replace: true });
    } catch (error) {
      console.error("Failed to complete setup:", error);
      toast.error("Something went wrong. Please try again.");
      setIsProcessingCheckout(false);
    }
  }, [navigate]);

  const goToPreviousStep = () => {
    if (step > 2) setStep(step - 1);
  };

  const handleLogout = async () => {
    setShowLogoutDialog(false);
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate('/get-started');
  };

  const handleVerifyCode = async () => {
    if (otpCode.length !== 6) {
      toast.error("Please enter the 6-digit code");
      return;
    }

    setVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-auth-email?action=verify", {
        body: { email: pendingVerificationEmail, code: otpCode, type: "signup" },
      });

      if (error) throw error;

      if (data?.valid) {
        // Sign out the user - they must manually login
        await supabase.auth.signOut();
        toast.success("Email verified! Please sign in to continue.");
        // Redirect to login page with redirect back to starter onboarding
        navigate(`/auth?mode=login&redirect=${encodeURIComponent(`/starter-onboarding?plan=${selectedPlan}`)}`);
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
      const emailSent = await sendVerificationEmail(pendingVerificationEmail);
      if (emailSent) {
        toast.success("Verification code sent! Check your inbox.");
        setOtpCode("");
        startCountdown();
      } else {
        toast.error("Failed to send verification code. Please try again.");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to send verification code.");
    } finally {
      setResending(false);
    }
  };

  const renderEmailVerificationScreen = () => (
    <div className="w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <Card className="p-6 border border-border bg-card text-center">
        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShieldCheck className="w-8 h-8 text-amber-600" />
        </div>

        <h2 className="text-2xl font-bold text-foreground mb-2">Verify your email</h2>
        <p className="text-muted-foreground mb-2">Enter the 6-digit code sent to</p>
        <p className="font-medium text-foreground mb-6">{pendingVerificationEmail}</p>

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
              "Send verification code"
            ) : (
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Resend in {formatTime(countdown)}
              </span>
            )}
          </Button>
        </div>
      </Card>
    </div>
  );

  const renderStep = () => {
    if (isCheckingSession || isProcessingCheckout) {
      return (
        <div className="w-full max-w-md mx-auto flex flex-col items-center justify-center py-12 gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          {isProcessingCheckout && (
            <p className="text-muted-foreground">Setting up your trial...</p>
          )}
        </div>
      );
    }

    // Show email verification screen if needed
    if (needsEmailVerification) {
      return renderEmailVerificationScreen();
    }

    switch (step) {
      case 1:
        // Account creation (email + password only) with redirect back to starter-onboarding after verification
        const starterRedirectUrl = `/auth?mode=login&redirect=${encodeURIComponent(`/starter-onboarding?plan=${selectedPlan}`)}`;
        return <AccountCreationScreen onSuccess={handleAccountCreated} redirectUrl={starterRedirectUrl} />;
      case 2:
        // About yourself (name, gender, creator type)
        return (
          <AboutYourselfScreen
            onContinue={handleAboutYourselfComplete}
            initialData={{
              fullName: onboardingData.full_name,
              gender: onboardingData.gender,
              creatorType: onboardingData.creator_type,
            }}
            googleUserName={googleUserName}
          />
        );
      case 3:
        // Niche and audience (industries, follower count)
        return (
          <NicheAudienceScreen
            onContinue={handleNicheAudienceComplete}
            initialData={{
              industries: onboardingData.categories,
              followerCount: onboardingData.follower_count,
            }}
          />
        );
      case 4:
      case 5:
      case 6:
      case 7:
        // Questions (4 total)
        const questionIndex = step - 4;
        const question = questions[questionIndex];
        return (
          <QuestionCard
            key={question.id}
            question={question.prompt}
            options={question.options}
            selectedValue={onboardingData[question.id as keyof OnboardingData] as string}
            onSelect={(value) => handleQuestionSelect(question.id, value)}
          />
        );
      case 8:
        // Setup preview - final step that triggers Stripe checkout
        return <SetupPreview revenueGoal={onboardingData.ugc_revenue_goal} onComplete={handleSetupComplete} />;
      default:
        return null;
    }
  };

  const showBackButton = step > 2 && step < 8;
  const showProgress = step >= 2 && step <= 8;

  // Calculate progress percentage
  const getProgressStep = () => {
    if (step <= 1) return 0;
    return step - 1; // Step 2 = progress step 1, etc.
  };

  return (
    <div className="min-h-screen bg-[#FDF8F3] flex flex-col">
      <header className="p-4 sm:p-6 flex items-center justify-between">
        <Logo size="md" />
        <div className="flex items-center gap-4">
          {showProgress && (
            <div className="hidden sm:block">
              <OnboardingProgress step={getProgressStep()} totalSteps={TOTAL_STEPS - 1} />
            </div>
          )}
          {isAuthenticated && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowLogoutDialog(true)}
              className="text-muted-foreground hover:text-foreground gap-2"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          )}
        </div>
      </header>

      {showProgress && (
        <div className="sm:hidden px-4 mb-4">
          <OnboardingProgress step={getProgressStep()} totalSteps={TOTAL_STEPS - 1} />
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        {renderStep()}
        {showBackButton && (
          <div className="mt-8 flex items-center gap-4">
            <Button variant="ghost" onClick={goToPreviousStep} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          </div>
        )}
      </main>

      <ExitIntentModal
        open={showExitModal}
        onClose={() => setShowExitModal(false)}
        onContinue={() => setShowExitModal(false)}
      />

      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to log out?</AlertDialogTitle>
            <AlertDialogDescription>
              Your onboarding progress will be saved, but you'll need to log in again to continue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout}>Log out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default StarterOnboarding;
