import { ReactNode, useState, useEffect, lazy, Suspense, memo, useCallback, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Settings, Image, Megaphone, DollarSign, LogOut, Menu, X, Calculator, ChevronLeft, ChevronRight, Zap, Plus, MessageSquare, BookOpen, Headphones, Gem, ArrowRight, Building2, Inbox } from "lucide-react";
import millieAvatar from "@/assets/millie-avatar.png";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import Logo from "@/components/Logo";
import { useUnreadReplies } from "@/hooks/useUnreadReplies";
import { useSubscription } from "@/hooks/useSubscription";
import StarterUpgradeDialog from "@/components/StarterUpgradeDialog";
import { OnboardingChecklist } from "@/components/onboarding/OnboardingChecklist";

// Lazy load heavy dialogs - only loads when user opens them
const BuyCreditsDialog = lazy(() => import("@/components/BuyCreditsDialog"));
const GuideDialog = lazy(() => import("@/components/guide/GuideDialog"));

// TypeScript declaration for Tidio API
declare global {
  interface Window {
    tidioChatApi?: {
      show: () => void;
      hide: () => void;
      open: () => void;
      close: () => void;
    };
  }
}

interface DashboardLayoutProps {
  children: ReactNode;
}

const DashboardLayout = ({
  children
}: DashboardLayoutProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [buyCreditsOpen, setBuyCreditsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [bottomNavExpanded, setBottomNavExpanded] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const { unreadCount } = useUnreadReplies();

  // Sidebar is expanded when hovered or manually expanded
  const sidebarExpanded = !sidebarCollapsed || sidebarHovered;

  // Check if we should auto-open guide (after checkout success)
  useEffect(() => {
    const shouldShowGuide = localStorage.getItem('pittch_show_guide');
    if (shouldShowGuide) {
      localStorage.removeItem('pittch_show_guide');
      // Small delay to let the dashboard render first
      setTimeout(() => {
        setGuideOpen(true);
      }, 500);
    }
  }, []);

  useEffect(() => {
    const {
      data: {
        subscription: authSubscription
      }
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (!session) {
        navigate('/auth');
      }
    });
    supabase.auth.getSession().then(({
      data: {
        session
      }
    }) => {
      setUser(session?.user ?? null);
      if (!session) {
        navigate('/auth');
      }
    });
    return () => authSubscription.unsubscribe();
  }, [navigate]);

  // Scroll detection for hiding mobile banner
  useEffect(() => {
    let lastScrollY = 0;
    let ticking = false;
    
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;
          // Hide banner when scrolled down more than 50px
          setScrolledDown(currentScrollY > 50 && currentScrollY > lastScrollY);
          lastScrollY = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Use centralized subscription context instead of fetching here
  // This eliminates duplicate API calls that were causing Chrome to freeze
  const subscriptionContext = useSubscription();
  
  // Sync local state from context for UI display
  useEffect(() => {
    if (subscriptionContext.subscription && !subscriptionContext.loading) {
      setSubscription(subscriptionContext.subscription);
      
      // Check for low AI credits notification
      const data = subscriptionContext.subscription;
      const isPaidUser = subscriptionContext.isPaid;
      
      if (user && isPaidUser && data.ai_credits_limit > 0) {
        const creditsUsed = data.ai_credits_used || 0;
        const creditsLimit = data.ai_credits_limit;
        const creditsRemaining = creditsLimit - creditsUsed;
        const percentRemaining = (creditsRemaining / creditsLimit) * 100;
        
        const notificationKey = `low_credits_shown_${user.id}_${creditsRemaining}`;
        const alreadyShown = sessionStorage.getItem(notificationKey);
        
        if (percentRemaining <= 20 && percentRemaining > 0 && !alreadyShown) {
          sessionStorage.setItem(notificationKey, 'true');
          toast.warning(
            `You have ${creditsRemaining} AI credits remaining (${Math.round(percentRemaining)}%). Buy more to continue using AI features.`,
            {
              duration: 8000,
              action: {
                label: 'Buy Credits',
                onClick: () => navigate('/manage-subscription'),
              },
            }
          );
        } else if (creditsRemaining === 0 && !alreadyShown) {
          sessionStorage.setItem(notificationKey, 'true');
          toast.error(
            'You have no AI credits remaining. Buy more to continue using AI features.',
            {
              duration: 10000,
              action: {
                label: 'Buy Credits',
                onClick: () => navigate('/manage-subscription'),
              },
            }
          );
        }
      }
    }
  }, [subscriptionContext.subscription, subscriptionContext.loading, subscriptionContext.isPaid, user, navigate]);

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Memoize callbacks to prevent recreating on every render
  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate('/');
  }, [navigate]);

  const handleOpenSupport = useCallback(() => {
    if (window.tidioChatApi) {
      window.tidioChatApi.show();
      window.tidioChatApi.open();
    }
  }, []);

  // Memoize menu items to prevent recreation on every render
  const menuItems = useMemo(() => [{
    icon: Building2,
    label: "Brands",
    path: "/brands"
  }, {
    icon: Megaphone,
    label: "Campaigns",
    path: "/campaigns"
  }, {
    icon: Inbox,
    label: "Inbox",
    path: "/conversations",
    badge: unreadCount
  }, {
    icon: DollarSign,
    label: "Deals",
    path: "/deals"
  }, {
    icon: Image,
    label: "Portfolio",
    path: "/portfolio/edit"
  }, {
    icon: Calculator,
    label: "Rate Calculator",
    path: "/rate-calculator"
  }, {
    icon: null,
    customIcon: millieAvatar,
    label: "Millie",
    path: "/millie"
  }, {
    icon: Settings,
    label: "Settings",
    path: "/settings"
  }] as { icon: any; customIcon?: string; label: string; path: string; badge?: number }[], [unreadCount]);

  // Memoize bottom nav items
  const bottomNavItems = useMemo(() => [
    { icon: Building2, label: "Brands", path: "/brands" },
    { icon: Megaphone, label: "Campaigns", path: "/campaigns" },
    { icon: Inbox, label: "Inbox", path: "/conversations", badge: unreadCount },
    { icon: DollarSign, label: "Deals", path: "/deals" },
    { icon: null, customIcon: millieAvatar, label: "Millie", path: "/millie" },
  ] as { icon: any; customIcon?: string; label: string; path: string; badge?: number }[], [unreadCount]);

  const isPaid = subscription?.plan === 'growth' || subscription?.plan === 'pro';
  // Starter trial banner ONLY shows for 'starter' plan users in trial - NOT Growth/Pro/Portfolio
  const isStarterTrial = subscriptionContext.isStarterTrial;
  const starterTrialHoursRemaining = subscriptionContext.starterTrialHoursRemaining;
  // Legacy trial logic for non-starter plans (should not apply to Growth/Pro users)
  const isTrial = !isPaid && !isStarterTrial && subscription?.is_trial === true;
  const showFreePlanBanner = !isPaid && subscription?.plan === 'free' && !isTrial && !isStarterTrial;
  
  // Calculate remaining for Starter trial banner
  const brandsRemaining = subscription ? Math.max(0, (subscription.unlocks_limit || 0) - (subscription.unlocks_used || 0)) : 0;
  const aiCreditsRemaining = subscription ? Math.max(0, (subscription.ai_credits_limit || 0) - (subscription.ai_credits_used || 0)) : 0;
  
  // Format trial time remaining for display
  const getTrialTimeDisplay = (hours: number | null): string | null => {
    if (hours === null || hours <= 0) return null;
    if (hours >= 24) {
      const days = Math.ceil(hours / 24);
      return `${days} day${days > 1 ? 's' : ''}`;
    }
    return `${hours} hour${hours > 1 ? 's' : ''}`;
  };
  
  const trialTimeDisplay = getTrialTimeDisplay(starterTrialHoursRemaining);
  
  // Show starter trial banner only if in active trial with time remaining
  const showStarterTrialBanner = isStarterTrial && starterTrialHoursRemaining !== null && starterTrialHoursRemaining > 0;
  
  // Check if any banner is showing for mobile padding calculation
  const showBanner = showFreePlanBanner || showStarterTrialBanner;
  
  return <div className="min-h-screen bg-background overflow-x-hidden w-full">
      
      {/* Desktop Banners - show at top */}
      <div className="hidden md:block">
        
        {/* Starter Trial Banner - subtle muted banner for starter users in trial */}
        {showStarterTrialBanner && (
          <div className="bg-muted border-b py-2 px-4 text-center text-xs sm:text-sm font-medium text-foreground">
            <span className="inline-flex items-center gap-2 justify-center flex-wrap">
              <span>
                You've unlocked <span className={cn("font-semibold", brandsRemaining <= 2 && "text-destructive")}>{10 - brandsRemaining}/10</span> emails. Trial ends in {trialTimeDisplay}.
              </span>
              <Button 
                variant="default" 
                size="sm"
                className="ml-2 h-7 text-xs font-semibold uppercase"
                onClick={() => setShowUpgradeDialog(true)}
              >
                Upgrade to unlock more
              </Button>
            </span>
          </div>
        )}
        
        {/* Free Plan Banner - for users on free plan without trial */}
        {showFreePlanBanner && (
          <div className="bg-muted py-2 px-4 text-center text-xs sm:text-sm font-medium text-foreground">
            📋 You're on the Free Plan
            <Button variant="link" className="text-primary underline ml-2 text-xs sm:text-sm h-auto p-0" onClick={() => navigate('/subscription')}>
              Upgrade to unlock features
            </Button>
          </div>
        )}
      </div>
      
      {/* Mobile Banners - fixed below the header, hides on scroll down */}
      <div className="md:hidden">
        {showStarterTrialBanner && (
          <div className={cn(
            "fixed top-14 left-0 right-0 z-40 bg-muted border-b py-1.5 px-3 text-center text-xs font-medium text-foreground shadow-sm transition-transform duration-300",
            scrolledDown && "-translate-y-full"
          )}>
            <span className="inline-flex items-center gap-1.5 justify-center">
              <span className={cn(brandsRemaining <= 2 && "text-destructive")}>
                {10 - brandsRemaining}/10 unlocks
              </span>
              <span className="text-muted-foreground">•</span>
              <span>{trialTimeDisplay}</span>
              <Button 
                variant="default" 
                size="sm"
                className="ml-1.5 h-5 text-[10px] px-2 font-semibold uppercase" 
                onClick={() => setShowUpgradeDialog(true)}
              >
                Upgrade
              </Button>
            </span>
          </div>
        )}
        
        {showFreePlanBanner && (
          <div className={cn(
            "fixed top-14 left-0 right-0 z-40 bg-background/95 backdrop-blur-sm py-1.5 px-3 text-center text-xs font-medium text-foreground border-b border-border/50 shadow-sm transition-transform duration-300",
            scrolledDown && "-translate-y-full"
          )}>
            📋 Free Plan
            <Button variant="link" className="text-primary underline ml-2 text-xs h-auto p-0" onClick={() => navigate('/subscription')}>
              Upgrade
            </Button>
          </div>
        )}
      </div>

      <div className="flex">
        {/* Sidebar - Desktop */}
        <aside 
          className={cn(
            "hidden md:flex min-h-screen flex-col border-r border-gray-200 bg-white transition-all duration-300 ease-in-out",
            sidebarExpanded ? "w-72" : "w-20"
          )}
          onMouseEnter={() => setSidebarHovered(true)}
          onMouseLeave={() => setSidebarHovered(false)}
        >
          <div className="p-4">
            <div className={cn(
              "flex items-center gap-2 mb-8",
              sidebarExpanded ? "justify-start" : "justify-center"
            )}>
              <Logo size="md" iconOnly={!sidebarExpanded} />
            </div>

            <nav className="space-y-1">
              {menuItems.map(item => {
                const isActive = location.pathname === item.path;
                return <button 
                  key={item.path} 
                  onClick={() => navigate(item.path)} 
                  className={cn(
                    "w-full flex items-center rounded-lg transition-all group relative",
                    sidebarExpanded ? "gap-3 px-3 py-2.5" : "justify-center p-3",
                    isActive ? "bg-gray-900 text-white" : "text-muted-foreground hover:bg-gray-100 hover:text-foreground"
                  )}
                  title={!sidebarExpanded ? item.label : undefined}
                >
                  <div className="relative flex items-center justify-center w-5 h-5">
                    {item.customIcon ? (
                      <img src={item.customIcon} alt={item.label} className={cn(
                        "flex-shrink-0 h-5 w-5 rounded-full transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6 ring-2 ring-offset-1",
                        isActive ? "ring-white/50 ring-offset-gray-900" : "ring-primary/30 ring-offset-white grayscale"
                      )} />
                    ) : (
                      <item.icon className={cn(
                        "flex-shrink-0 h-5 w-5",
                        isActive ? "text-white" : "text-[#1F2937]"
                      )} />
                    )}
                  </div>
                  <span className={cn(
                    "whitespace-nowrap overflow-hidden transition-all duration-300",
                    sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
                  )}>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && sidebarExpanded && (
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground animate-pulse">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>;
              })}
            </nav>

            {/* Affiliate Program Banner */}
            {sidebarExpanded ? (
              <a
                href="https://pittch.ai/affiliate"
                target="_blank"
                rel="noopener noreferrer"
                className="block mt-6 p-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Gem className="h-5 w-5 text-white" />
                    <div>
                      <p className="text-sm font-semibold text-white">Affiliate Program</p>
                      <p className="text-xs text-white/80">30% commission, forever.</p>
                    </div>
                  </div>
                  <div className="h-8 w-8 rounded-lg bg-indigo-700 flex items-center justify-center">
                    <ArrowRight className="h-4 w-4 text-white" />
                  </div>
                </div>
              </a>
            ) : (
              <a
                href="https://pittch.ai/affiliate"
                target="_blank"
                rel="noopener noreferrer"
                className="block mt-6 p-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all cursor-pointer"
                title="Affiliate Program - 30% commission"
              >
                <div className="flex items-center justify-center">
                  <Gem className="h-5 w-5 text-white" />
                </div>
              </a>
            )}

            {/* Onboarding Checklist for Free Users */}
            <OnboardingChecklist collapsed={!sidebarExpanded} />

            {/* AI Credits Indicator */}
            {subscription && (subscription.ai_credits_limit > 0 || isPaid) && (
              <div className={cn(
                "mt-6 p-3 rounded-lg bg-accent border border-primary/20",
                !sidebarExpanded && "p-2"
              )}>
                {sidebarExpanded ? (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Zap className="h-4 w-4 text-primary" />
                        <span className="text-xs font-medium text-foreground">AI Credits</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {subscription.ai_credits_used || 0}/{subscription.ai_credits_limit || 0}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ 
                          width: `${Math.min(100, ((subscription.ai_credits_used || 0) / (subscription.ai_credits_limit || 1)) * 100)}%` 
                        }}
                      />
                    </div>
                    {(subscription.ai_credits_limit - (subscription.ai_credits_used || 0)) <= (subscription.ai_credits_limit * 0.2) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-full mt-2 text-xs text-primary hover:text-primary hover:bg-accent h-7"
                        onClick={() => setBuyCreditsOpen(true)}
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Buy More Credits
                      </Button>
                    )}
                  </>
                ) : (
                  <div 
                    className="flex flex-col items-center cursor-pointer" 
                    title={`AI Credits: ${subscription.ai_credits_used || 0}/${subscription.ai_credits_limit || 0}`}
                    onClick={() => navigate('/manage-subscription')}
                  >
                    <Zap className="h-4 w-4 text-primary" />
                    <span className="text-[10px] text-muted-foreground mt-1">
                      {(subscription.ai_credits_limit || 0) - (subscription.ai_credits_used || 0)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-auto p-4">
            {/* Collapse/Expand Button */}
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "w-full mb-4 text-muted-foreground hover:text-foreground hover:bg-gray-100",
                sidebarExpanded ? "justify-start" : "justify-center"
              )}
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              {sidebarCollapsed ? (
                <>
                  <ChevronRight className="h-4 w-4 flex-shrink-0 text-[#1F2937]" />
                  <span className={cn(
                    "ml-3 whitespace-nowrap overflow-hidden transition-all duration-300",
                    sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
                  )}>Pin Sidebar</span>
                </>
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4 flex-shrink-0 text-[#1F2937]" />
                  <span className={cn(
                    "ml-3 whitespace-nowrap overflow-hidden transition-all duration-300",
                    sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
                  )}>Collapse</span>
                </>
              )}
            </Button>

            {!isPaid && subscription?.plan === 'free' && sidebarExpanded && (
              <div className="mb-4 p-4 rounded-xl bg-muted border border-border">
                <Badge className="mb-2 bg-primary/10 text-primary border-0">Free Plan</Badge>
                <p className="text-sm text-muted-foreground mb-3">
                  Upgrade to unlock unlimited campaigns
                </p>
                <Button size="sm" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-full" onClick={() => navigate('/subscription')}>
                  Upgrade to Pro
                </Button>
              </div>
            )}
            
            {/* Guide Button */}
            <Button 
              variant="ghost" 
              className={cn(
                "w-full text-muted-foreground hover:text-foreground hover:bg-gray-100 mb-2",
                sidebarExpanded ? "justify-start" : "justify-center"
              )}
              onClick={() => setGuideOpen(true)}
              title={!sidebarExpanded ? "Guide" : undefined}
            >
              <BookOpen className="flex-shrink-0 h-5 w-5 text-[#1F2937]" />
              <span className={cn(
                "ml-3 whitespace-nowrap overflow-hidden transition-all duration-300",
                sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
              )}>Guide</span>
            </Button>

            {/* Get Support Button */}
            <Button 
              variant="ghost" 
              className={cn(
                "w-full text-muted-foreground hover:text-foreground hover:bg-gray-100 mb-2",
                sidebarExpanded ? "justify-start" : "justify-center"
              )}
              onClick={handleOpenSupport}
              title={!sidebarExpanded ? "Get Support" : undefined}
            >
              <Headphones className="flex-shrink-0 h-5 w-5 text-[#1F2937]" />
              <span className={cn(
                "ml-3 whitespace-nowrap overflow-hidden transition-all duration-300",
                sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
              )}>Get Support</span>
            </Button>

            <Button 
              variant="ghost" 
              className={cn(
                "w-full text-muted-foreground hover:text-foreground hover:bg-gray-100",
                sidebarExpanded ? "justify-start" : "justify-center"
              )}
              onClick={handleLogout}
              title={!sidebarExpanded ? "Logout" : undefined}
            >
              <LogOut className={cn("flex-shrink-0 text-[#1F2937]", sidebarExpanded ? "h-5 w-5" : "h-6 w-6")} />
              <span className={cn(
                "ml-3 whitespace-nowrap overflow-hidden transition-all duration-300",
                sidebarExpanded ? "opacity-100 w-auto" : "opacity-0 w-0"
              )}>Logout</span>
            </Button>
          </div>
        </aside>

        {/* Mobile Header */}
        <div className="md:hidden">
          <div className="fixed top-0 left-0 right-0 border-b border-gray-200 px-4 h-14 flex items-center justify-between z-50 bg-white safe-area-pt">
            <Logo size="sm" />
            <Button 
              variant="ghost" 
              size="icon" 
              className="min-h-[44px] min-w-[44px]"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5 text-gray-900" /> : <Menu className="h-5 w-5 text-gray-900" />}
            </Button>
          </div>

          {/* Backdrop overlay */}
          <div 
            className={cn(
              "fixed inset-0 bg-black/50 z-40 transition-opacity duration-300",
              mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
            )}
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Slide-in menu */}
          <div className={cn(
            "fixed inset-y-0 right-0 w-[280px] max-w-[85vw] bg-white z-40 pt-16 px-4 pb-6 transition-transform duration-300 ease-out overflow-y-auto safe-area-pb",
            mobileMenuOpen ? "translate-x-0" : "translate-x-full"
          )}>
            <nav className="space-y-1">
              {menuItems.map(item => {
                const isActive = location.pathname === item.path;
                return <button 
                  key={item.path} 
                  onClick={() => {
                    navigate(item.path);
                    setMobileMenuOpen(false);
                  }} 
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3.5 rounded-lg transition-all group min-h-[48px]",
                    isActive ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
                  )}
                >
                  {item.customIcon ? (
                    <img src={item.customIcon} alt={item.label} className="h-5 w-5 rounded-full grayscale transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6" />
                  ) : (
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                  )}
                  <span className="text-sm font-medium">{item.label}</span>
                </button>;
              })}

              {/* Affiliate Program Banner - Mobile */}
              <a
                href="https://pittch.ai/affiliate"
                target="_blank"
                rel="noopener noreferrer"
                className="block mt-4 p-4 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Gem className="h-5 w-5 text-white" />
                    <div>
                      <p className="text-sm font-semibold text-white">Affiliate Program</p>
                      <p className="text-xs text-white/80">30% commission, forever.</p>
                    </div>
                  </div>
                  <div className="h-8 w-8 rounded-lg bg-indigo-700 flex items-center justify-center">
                    <ArrowRight className="h-4 w-4 text-white" />
                  </div>
                </div>
              </a>

              {/* AI Credits - Mobile */}
              {subscription && (subscription.ai_credits_limit > 0 || isPaid) && (
                <div className="mt-4 p-4 rounded-lg bg-accent border border-primary/20">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Zap className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium text-foreground">AI Credits</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {subscription.ai_credits_used || 0}/{subscription.ai_credits_limit || 0}
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ 
                        width: `${Math.min(100, ((subscription.ai_credits_used || 0) / (subscription.ai_credits_limit || 1)) * 100)}%` 
                      }}
                    />
                  </div>
                  {(subscription.ai_credits_limit - (subscription.ai_credits_used || 0)) <= (subscription.ai_credits_limit * 0.2) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full mt-3 text-sm min-h-[44px]"
                      onClick={() => {
                        setBuyCreditsOpen(true);
                        setMobileMenuOpen(false);
                      }}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Buy More Credits
                    </Button>
                  )}
                </div>
              )}

              {/* Guide Button - Mobile */}
              <Button 
                variant="ghost" 
                className="w-full justify-start text-gray-600 mt-4 min-h-[48px]" 
                onClick={() => {
                  setGuideOpen(true);
                  setMobileMenuOpen(false);
                }}
              >
                <BookOpen className="h-5 w-5 mr-3" />
                Guide
              </Button>

              {/* Get Support Button - Mobile */}
              <Button 
                variant="ghost" 
                className="w-full justify-start text-gray-600 mt-2 min-h-[48px]" 
                onClick={() => {
                  handleOpenSupport();
                  setMobileMenuOpen(false);
                }}
              >
                <Headphones className="h-5 w-5 mr-3" />
                Get Support
              </Button>

              <Button 
                variant="ghost" 
                className="w-full justify-start text-gray-600 mt-2 min-h-[48px]" 
                onClick={handleLogout}
              >
                <LogOut className="h-5 w-5 mr-3" />
                Logout
              </Button>
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto bg-background">
          <div className={cn(
            "md:p-8 p-4 md:pt-8 pb-24 md:pb-8 min-h-full max-w-full",
            showBanner ? "pt-[120px]" : "pt-20"
          )}>
            {children}
          </div>
        </main>
      </div>

      {/* Bottom Navigation - Mobile (Always Visible) */}
      <nav 
        className="md:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-border z-50 safe-area-pb h-16"
      >
        <div className="flex items-center justify-around h-full">
          {bottomNavItems.map(item => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full min-h-[56px] transition-colors relative touch-manipulation",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <div className="relative">
                  {item.customIcon ? (
                    <img 
                      src={item.customIcon} 
                      alt={item.label} 
                      className={cn(
                        "h-6 w-6 rounded-full transition-all",
                        isActive ? "ring-2 ring-primary ring-offset-1" : "grayscale opacity-70"
                      )} 
                    />
                  ) : (
                    <item.icon className="h-5 w-5" />
                  )}
                </div>
                <span className="text-[10px] mt-1 font-medium">{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center flex-1 h-full min-h-[56px] text-muted-foreground touch-manipulation"
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px] mt-1 font-medium">More</span>
          </button>
        </div>
      </nav>
      
      {/* Buy Credits Dialog - Lazy loaded */}
      {buyCreditsOpen && (
        <Suspense fallback={null}>
          <BuyCreditsDialog open={buyCreditsOpen} onOpenChange={setBuyCreditsOpen} />
        </Suspense>
      )}
      
      {/* Guide Dialog - Lazy loaded */}
      {guideOpen && (
        <Suspense fallback={null}>
          <GuideDialog open={guideOpen} onOpenChange={setGuideOpen} />
        </Suspense>
      )}
      
      {/* Starter Upgrade Dialog */}
      <StarterUpgradeDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        limitType="unlocks"
        limitReached={10}
      />
    </div>;
};

export default DashboardLayout;