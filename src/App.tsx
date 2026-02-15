import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import SubscriptionGuard from "./components/SubscriptionGuard";
import { SubscriptionProvider } from "./contexts/SubscriptionContext";

// Eager load critical above-the-fold page
import Landing from "./pages/Landing";

// Lazy load all other pages for code splitting
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Auth = lazy(() => import("./pages/Auth"));
const Contact = lazy(() => import("./pages/Contact"));

const CheckoutSuccess = lazy(() => import("./pages/CheckoutSuccess"));
const Settings = lazy(() => import("./pages/Settings"));
const Campaigns = lazy(() => import("./pages/Campaigns"));
const CampaignCreate = lazy(() => import("./pages/CampaignCreate"));
const CampaignDetail = lazy(() => import("./pages/CampaignDetail"));
const Deals = lazy(() => import("./pages/Deals"));
const Subscription = lazy(() => import("./pages/Subscription"));
const Subscribe = lazy(() => import("./pages/Subscribe"));
const ManageSubscription = lazy(() => import("./pages/ManageSubscription"));
const RateCalculator = lazy(() => import("./pages/RateCalculator"));
const Millie = lazy(() => import("./pages/Millie"));
const Emails = lazy(() => import("./pages/Emails"));
const Conversations = lazy(() => import("./pages/Conversations"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminImportLeads = lazy(() => import("./pages/AdminImportLeads"));
const NotFound = lazy(() => import("./pages/NotFound"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const BlogTag = lazy(() => import("./pages/BlogTag"));
const BlogAuthor = lazy(() => import("./pages/BlogAuthor"));
const BlogCategory = lazy(() => import("./pages/BlogCategory"));
const Affiliate = lazy(() => import("./pages/Affiliate"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const ClaimSubscription = lazy(() => import("./pages/ClaimSubscription"));
const AdLanding = lazy(() => import("./pages/AdLanding"));
const StarterOnboarding = lazy(() => import("./pages/StarterOnboarding"));
const PortfolioSignup = lazy(() => import("./pages/PortfolioSignup"));
const PortfolioEdit = lazy(() => import("./pages/PortfolioEdit"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const DashboardPortfolioEditor = lazy(() => import("./pages/DashboardPortfolioEditor"));
const Brands = lazy(() => import("./pages/Brands"));
 const BrandLists = lazy(() => import("./pages/BrandLists"));

// Billing pages
const BillingSuccess = lazy(() => import("./pages/BillingSuccess"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes (formerly cacheTime)
      refetchOnWindowFocus: false, // Prevent refetch on tab switch - improves perceived performance
      retry: 1, // Reduce retries for faster failure feedback
    },
  },
});

// Minimal loading fallback for route transitions
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <SubscriptionProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
        <div className="min-h-screen w-full overflow-x-hidden">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Landing />} />
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/subscribe" element={<Subscribe />} />
              <Route path="/checkout-success" element={<CheckoutSuccess />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/tag/:slug" element={<BlogTag />} />
              <Route path="/blog/author/:slug" element={<BlogAuthor />} />
              <Route path="/blog/category/:slug" element={<BlogCategory />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="/affiliate" element={<Affiliate />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/claim-subscription" element={<ClaimSubscription />} />
              <Route path="/get-started" element={<AdLanding />} />
              <Route path="/starter-onboarding" element={<StarterOnboarding />} />
              
              {/* Portfolio routes */}
              <Route path="/portfolio/signup" element={<PortfolioSignup />} />
              <Route path="/portfolio/edit" element={<SubscriptionGuard><DashboardPortfolioEditor /></SubscriptionGuard>} />
              <Route path="/portfolio/standalone" element={<PortfolioEdit />} />
              <Route path="/portfolio/:slug" element={<Portfolio />} />
              
              {/* Billing routes - redirect legacy routes to /subscribe */}
              <Route path="/paywall" element={<Subscribe />} />
              <Route path="/billing/success" element={<BillingSuccess />} />
              <Route path="/usage-limit" element={<Subscribe />} />
              
              {/* Protected routes - require active subscription */}
              <Route path="/dashboard" element={<Navigate to="/brands" replace />} />
              <Route path="/dashboard/portfolio" element={<Navigate to="/portfolio/edit" replace />} />
              <Route path="/brands" element={<SubscriptionGuard><Brands /></SubscriptionGuard>} />
               <Route path="/brands/lists" element={<SubscriptionGuard><BrandLists /></SubscriptionGuard>} />
              <Route path="/settings" element={<SubscriptionGuard><Settings /></SubscriptionGuard>} />
              <Route path="/campaigns" element={<SubscriptionGuard><Campaigns /></SubscriptionGuard>} />
              <Route path="/campaigns/create" element={<SubscriptionGuard><CampaignCreate /></SubscriptionGuard>} />
              <Route path="/campaigns/:id" element={<SubscriptionGuard><CampaignDetail /></SubscriptionGuard>} />
              <Route path="/deals" element={<SubscriptionGuard><Deals /></SubscriptionGuard>} />
              <Route path="/subscription" element={<SubscriptionGuard><Subscription /></SubscriptionGuard>} />
              <Route path="/manage-subscription" element={<SubscriptionGuard><ManageSubscription /></SubscriptionGuard>} />
              <Route path="/rate-calculator" element={<SubscriptionGuard><RateCalculator /></SubscriptionGuard>} />
              <Route path="/millie" element={<SubscriptionGuard><Millie /></SubscriptionGuard>} />
              <Route path="/invoices" element={<Navigate to="/deals" replace />} />
              <Route path="/emails" element={<SubscriptionGuard><Emails /></SubscriptionGuard>} />
              <Route path="/conversations" element={<SubscriptionGuard><Conversations /></SubscriptionGuard>} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/import-leads" element={<AdminImportLeads />} />
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </BrowserRouter>
      </TooltipProvider>
    </SubscriptionProvider>
  </QueryClientProvider>
);

export default App;
