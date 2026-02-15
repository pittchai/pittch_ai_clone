import { useState, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { captureUtmParams } from "@/lib/utm-tracking";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  Check,
  Menu,
  X,
  ArrowRight,
  Wand2,
  Search,
  Calculator,
  FileText,
  Lightbulb,
  FileCheck,
  Video,
  MessageSquare,
  Receipt,
  Star,
  ChevronRight,
  ChevronLeft,
  Folder,
  DollarSign,
  Clock,
  TrendingUp,
  Zap,
  Waypoints,
  RefreshCw,
  LayoutGrid,
  Calendar,
  Mail,
  AlertTriangle,
  Plus,
} from "lucide-react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import Logo from "@/components/Logo";
import millieAvatar from "@/assets/millie-avatar.webp";
import AnimatedCounter from "@/components/AnimatedCounter";
import { PricingCard, growthFeatures, growthLimits, proFeatures, proLimits } from "@/components/pricing/PricingCard";
import { LandingVideo } from "@/components/LandingVideo";

// Brand logo imports
import hiltonLogo from "@/assets/brands/hilton.png";
import nordstromLogo from "@/assets/brands/nordstrom.png";
import aloLogo from "@/assets/brands/alo.png";
import doseOfColorsLogo from "@/assets/brands/dose-of-colors.png";
import kateSpadeLogo from "@/assets/brands/kate-spade.jpg";
import massimoDuttiLogo from "@/assets/brands/massimo-dutti.png";
import poppiLogo from "@/assets/brands/poppi.webp";

// Brand logos for scroller
const brandLogos = [
  { name: "Hilton Grand Vacations", src: hiltonLogo },
  { name: "Nordstrom", src: nordstromLogo },
  { name: "Alo Yoga", src: aloLogo },
  { name: "Dose of Colors", src: doseOfColorsLogo },
  { name: "Kate Spade", src: kateSpadeLogo },
  { name: "Massimo Dutti", src: massimoDuttiLogo },
  { name: "Poppi", src: poppiLogo },
];

// Text testimonials with profile pictures
const textTestimonials = [
  {
    name: "Sarah M.",
    role: "Beauty Creator",
    image: "https://randomuser.me/api/portraits/women/44.jpg",
    quote: "I've closed over $8,500 in brand deals using Pittch. The automated follow-ups alone have doubled my response rate. I can't imagine going back to manual outreach."
  },
  {
    name: "Marcus J.",
    role: "Fitness Content",
    image: "https://randomuser.me/api/portraits/men/32.jpg",
    quote: "Pittch completely transformed how I approach brand partnerships. I went from getting ignored to having brands respond within days. The AI pitch writing is a game-changer."
  },
  {
    name: "Elena R.",
    role: "Lifestyle UGC",
    image: "https://randomuser.me/api/portraits/women/68.jpg",
    quote: "Since switching to Pittch, I've been closing deals with brands I never thought I could reach. The verified decision-maker emails make all the difference."
  },
  {
    name: "Jordan K.",
    role: "Food Creator",
    image: "https://randomuser.me/api/portraits/men/75.jpg",
    quote: "There aren't enough positive things to say about Pittch. They understand exactly what creators need and have helped me 3x my monthly brand income."
  },
  {
    name: "Ashley T.",
    role: "Tech Reviewer",
    image: "https://randomuser.me/api/portraits/women/89.jpg",
    quote: "Since using Pittch, I've closed $12K+ in brand deals while spending 90% less time on outreach. The AI handles everything I used to stress about."
  }
];

// JSON-LD structured data for SEO
const jsonLdSchema = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "Pittch",
    "url": "https://pittch.ai",
    "description": "AI-powered platform for UGC creators to find brand contacts, pitch in bulk, follow up automatically, and get paid faster.",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://pittch.ai/brands?search={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Close More Brand Deals With Automated Outreach",
    "url": "https://pittch.ai",
    "description": "AI-powered platform for UGC creators to find brand contacts, pitch in bulk, follow up automatically, and get paid faster.",
    "inLanguage": "en",
    "isPartOf": {
      "@type": "WebSite",
      "name": "Pittch",
      "url": "https://pittch.ai"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Pittch",
    "url": "https://pittch.ai",
    "logo": "https://pittch.ai/pittch-icon.png",
    "description": "Pittch is an AI-powered platform helping UGC creators find brand contacts, pitch in bulk, follow up automatically, and get paid faster.",
    "sameAs": [
      "https://www.instagram.com/pittch.ai",
      "https://www.tiktok.com/@pittch.ai"
    ]
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "Pittch",
    "url": "https://pittch.ai",
    "description": "AI-powered platform for UGC creators to find brand contacts, pitch in bulk, follow up automatically, and get paid faster.",
    "operatingSystem": "All",
    "applicationCategory": "BusinessApplication",
    "offers": {
      "@type": "AggregateOffer",
      "lowPrice": "0",
      "highPrice": "95",
      "priceCurrency": "USD",
      "offerCount": "3"
    }
  }
];

const Landing = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [billingInterval, setBillingInterval] = useState<"monthly" | "annual">("monthly");
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  // Capture UTM params on page load
  useEffect(() => {
    captureUtmParams();
  }, []);

  return (
    <>
      <Helmet>
        <title>Close More Brand Deals Faster with AI-Powered Pitches</title>
        <meta name="description" content="AI-powered platform for UGC creators to find brand contacts, pitch in bulk, follow up automatically, and get paid faster." />
        <link rel="canonical" href="https://pittch.ai" />
        <script type="application/ld+json">
          {JSON.stringify(jsonLdSchema)}
        </script>
      </Helmet>
    <div className="min-h-screen bg-white overflow-x-hidden w-full max-w-[100vw]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                if (location.pathname === "/") {
                  const heroSection = document.getElementById("hero");
                  if (heroSection) {
                    heroSection.scrollIntoView({ behavior: "smooth", block: "start" });
                  } else {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                } else {
                  navigate("/");
                  setTimeout(() => {
                    const heroSection = document.getElementById("hero");
                    if (heroSection) {
                      heroSection.scrollIntoView({ behavior: "smooth", block: "start" });
                    } else {
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  }, 100);
                }
              }}
              className="cursor-pointer"
              aria-label="Go to homepage"
            >
              <Logo size="md" />
            </button>

            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-gray-600 hover:text-gray-900 transition-colors font-medium">
                Features
              </a>
              <a href="#meet-millie" className="text-gray-600 hover:text-gray-900 transition-colors font-medium">
                Meet Millie
              </a>
              <a href="#pricing" className="text-gray-600 hover:text-gray-900 transition-colors font-medium">
              Pricing
              </a>
            </div>

            <div className="hidden md:flex items-center gap-4">
              <button onClick={() => navigate("/auth")} className="text-gray-600 hover:text-gray-900 font-medium">
                Login
              </button>
              <button
                onClick={() => navigate("/onboarding?fresh=true")}
                className="bg-[#FC4C03] hover:bg-[#E04503] text-white rounded-full px-6 py-2.5 transition-colors font-medium"
              >
                Get Started
              </button>
            </div>

            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden min-h-[44px] min-w-[44px] touch-manipulation"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden mt-4 bg-white rounded-2xl shadow-lg p-4 flex flex-col gap-2">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-600 py-3 min-h-[44px] font-medium flex items-center touch-manipulation"
              >
                Features
              </a>
              <a
                href="#meet-millie"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-600 py-3 min-h-[44px] font-medium flex items-center touch-manipulation"
              >
                Meet Millie
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-600 py-3 min-h-[44px] font-medium flex items-center touch-manipulation"
              >
                Pricing
              </a>
              <button
                onClick={() => {
                  navigate("/auth");
                  setMobileMenuOpen(false);
                }}
                className="text-gray-600 py-3 min-h-[44px] font-medium text-left touch-manipulation"
              >
                Login
              </button>
              <button
                onClick={() => {
                  navigate("/onboarding?fresh=true");
                  setMobileMenuOpen(false);
                }}
                className="bg-[#FC4C03] text-white rounded-full px-6 py-3 min-h-[48px] font-medium touch-manipulation"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section id="hero" className="pt-24 pb-6 sm:pt-28 sm:pb-8 md:pt-32 md:pb-12 overflow-hidden">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-4xl mx-auto mb-6 sm:mb-8 md:mb-12">
            {/* Social proof badge */}
            <div className="inline-flex items-center gap-2 bg-white rounded-full px-3 sm:px-5 py-2 sm:py-2.5 shadow-sm border border-gray-100 mb-4 sm:mb-6 md:mb-8">
              <div className="flex -space-x-1 sm:-space-x-1.5 shrink-0">
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#FC4C03] border-2 border-white"></div>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#3B82F6] border-2 border-white"></div>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-[#22C55E] border-2 border-white"></div>
              </div>
              <div className="flex items-center gap-1 sm:gap-1.5">
                <Star className="h-3.5 w-3.5 sm:h-5 sm:w-5 text-[#FC4C03] fill-[#FC4C03] shrink-0" />
                <span className="text-[10px] sm:text-sm text-gray-600 leading-tight">
                  <span className="font-semibold text-gray-900">4,900+</span> Creators Trust Pittch
                </span>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[68px] font-bold text-gray-900 mb-4 sm:mb-6 leading-[1.1] tracking-tight">
              Close More{" "}
              <span className="relative inline-block">
                Brand Deals
                <svg
                  className="absolute -bottom-1 left-0 w-full h-3"
                  viewBox="0 0 200 12"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M1 9C20 9 40 7 60 6C80 5 100 4 120 5C140 6 160 8 180 7C190 6.5 198 6 199 6"
                    stroke="#FC4C03"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <br />
              With Automated Outreach
            </h1>

            <p className="text-lg md:text-xl text-gray-500 mb-10 max-w-2xl mx-auto leading-relaxed">
              Built for Creators, Influencers & Agencies. Pitch the right contacts with 100K+ verified decision-maker emails, land high paying brand deals and get paid faster.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full px-4 sm:px-0">
              <button
                onClick={() => navigate("/onboarding?fresh=true")}
                className="flex items-center justify-center gap-2 bg-[#FC4C03] hover:bg-[#E04503] text-white rounded-full px-6 sm:px-8 py-4 min-h-[48px] transition-all hover:shadow-lg font-medium text-base sm:text-lg w-full sm:w-auto touch-manipulation"
              >
                Get Started
              </button>
              <button
                onClick={() => setVideoModalOpen(true)}
                className="flex items-center justify-center gap-2 bg-white border border-gray-200 hover:border-gray-300 text-gray-700 rounded-full px-6 sm:px-8 py-4 min-h-[48px] transition-colors font-medium shadow-sm w-full sm:w-auto touch-manipulation"
              >
                See How It Works
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Dashboard mockup with floating labels */}
          <div className="relative max-w-4xl mx-auto">
            {/* Floating Millie label - left */}
            <div className="absolute left-0 md:-left-8 top-1/3 z-20 hidden lg:flex items-center gap-2">
              <div className="bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium">Millie</div>
              <ChevronRight className="h-5 w-5 text-gray-400" />
            </div>

            {/* Floating You label - right */}
            <div className="absolute right-0 md:-right-8 top-1/3 z-20 hidden lg:flex items-center gap-2">
              <ChevronLeft className="h-5 w-5 text-gray-400" />
              <div className="bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium">You</div>
            </div>

            {/* AI-Powered Deal Finder label - left outside */}
            <div className="absolute -left-4 md:-left-24 bottom-1/4 z-20 hidden lg:flex items-center gap-1 text-gray-500 text-sm">
              <span>
                AI-Powered
                <br />
                Deal Finder
              </span>
              <div className="flex items-center">
                <svg width="40" height="20" viewBox="0 0 40 20" fill="none" className="text-gray-300">
                  <path
                    d="M0 10 Q 20 0, 40 10"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    strokeDasharray="3 2"
                  />
                </svg>
              </div>
            </div>

            {/* Smart Negotiations label - right outside */}
            <div className="absolute -right-4 md:-right-20 bottom-1/4 z-20 hidden lg:flex items-center gap-1 text-gray-500 text-sm">
              <div className="flex items-center">
                <svg width="40" height="20" viewBox="0 0 40 20" fill="none" className="text-gray-300">
                  <path
                    d="M40 10 Q 20 0, 0 10"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    strokeDasharray="3 2"
                  />
                </svg>
              </div>
              <span className="text-right">
                Smart
                <br />
                Negotiations
              </span>
            </div>

            {/* Browser chrome */}
            <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-200">
              <div className="bg-[#F5F5F5] px-4 py-3 flex items-center gap-4 border-b border-gray-200">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                  <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
                  <div className="w-3 h-3 rounded-full bg-[#28CA41]" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="bg-white rounded-lg px-4 py-1.5 flex items-center gap-2 text-sm text-gray-600 shadow-sm border border-gray-100 max-w-md w-full">
                    <Folder className="h-4 w-4 text-[#FC4C03]" />
                    Pittch Dashboard
                  </div>
                </div>
                <div className="w-16"></div>
              </div>

              {/* Dashboard content */}
              <div className="p-4 sm:p-6 bg-gray-50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-gray-900">Welcome back, Creator</h3>
                    <p className="text-gray-500 text-xs sm:text-sm">Thursday, January 16, 2025</p>
                  </div>
                  <div className="flex gap-2 sm:gap-3">
                    <button
                      onClick={() => navigate("/deals")}
                      className="bg-[#FC4C03] hover:bg-[#E04503] text-white px-3 sm:px-4 py-2 rounded-lg font-medium text-xs sm:text-sm flex items-center gap-1"
                    >
                      + Find Deals
                    </button>
                    <button
                      onClick={() => navigate("/millie")}
                      className="bg-white border border-gray-200 text-gray-700 px-3 sm:px-4 py-2 rounded-lg font-medium text-xs sm:text-sm"
                    >
                      Ask Millie
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
                  <div className="bg-[#FFF4EE] rounded-lg sm:rounded-xl p-2 sm:p-5 lg:border border-[#FFDDD1]">
                    <p className="text-[10px] sm:text-sm text-gray-600 mb-0.5 sm:mb-2 leading-tight">Active Pitches</p>
                    <p className="text-lg sm:text-2xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 leading-none">
                      124
                    </p>
                    <p className="text-[10px] sm:text-sm text-emerald-600 leading-tight">↑ 12% this week</p>
                  </div>
                  <div className="bg-[#FFF4EE] rounded-lg sm:rounded-xl p-2 sm:p-5 lg:border border-[#FFDDD1]">
                    <p className="text-[10px] sm:text-sm text-gray-600 mb-0.5 sm:mb-2 leading-tight">Deals Won</p>
                    <p className="text-lg sm:text-2xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 leading-none">
                      $18,450
                    </p>
                    <p className="text-[10px] sm:text-sm text-emerald-600 leading-tight">↑ 8 new deals</p>
                  </div>
                  <div className="bg-[#FFF4EE] rounded-lg sm:rounded-xl p-2 sm:p-5 lg:border border-[#FFDDD1]">
                    <p className="text-[10px] sm:text-sm text-gray-600 mb-0.5 sm:mb-2 leading-tight">Pending</p>
                    <p className="text-lg sm:text-2xl lg:text-4xl font-bold text-gray-900 mb-0.5 sm:mb-1 leading-none">
                      $2,100
                    </p>
                    <p className="text-[10px] sm:text-sm text-[#FC4C03] leading-tight">3 awaiting</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Your UGC Deal Flow, Automated Section */}
      <section className="py-10 sm:py-16 md:py-24 bg-gray-100">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 md:mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
              Automated Pitching Without the Guesswork
            </h2>
            <p className="text-base sm:text-lg text-gray-500 px-4 max-w-2xl mx-auto">
              Stop wasting time guessing who to contact, chasing emails, or rebuilding pitches from scratch. Pittch helps you find the right brands, personalize outreach, and track replies in one place.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 max-w-6xl mx-auto mb-8 sm:mb-12">
            {[
              {
                icon: Lightbulb,
                title: "Discover Brands",
                description: "Browse through our database of 100K+ decision maker emails at top brands",
              },
              {
                icon: TrendingUp,
                title: "Craft Pitches",
                description:
                  "Generate personalized, high-converting pitches that grab attention and land responses. No more writer's block.",
              },
              {
                icon: DollarSign,
                title: "Negotiate & Close",
                description:
                  "Use Millie, your AI negotiation coach, to secure the best rates and terms for every deal.",
              },
              {
                icon: Calendar,
                title: "Manage & Get Paid",
                description: "Track your campaigns, manage deliverables, and get paid on time with built-in invoicing.",
              },
            ].map((feature, i) => (
              <div
                key={i}
                className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-200 shadow-sm"
              >
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#FFF4EE] flex items-center justify-center mb-3 sm:mb-4">
                  <feature.icon className="h-5 w-5 sm:h-6 sm:w-6 text-[#FC4C03]" />
                </div>
                <h3 className="text-sm sm:text-lg font-semibold text-gray-900 mb-1 sm:mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>

          <div className="text-center">
            <button
              onClick={() => setVideoModalOpen(true)}
              className="inline-flex items-center gap-2 bg-[#FC4C03] text-white font-semibold px-5 sm:px-6 py-2.5 sm:py-3 rounded-full hover:bg-[#E04503] transition-colors text-sm sm:text-base min-h-[44px] touch-manipulation"
            >
              See It All In Action
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Brand Logo Scroller */}
      <section className="py-12 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 text-center mb-8">
          <p className="text-sm text-gray-500">Pittch creators have worked with brands like...</p>
        </div>
        <div className="relative w-full">
          <div className="flex animate-scroll-left items-center w-max">
            {[...brandLogos, ...brandLogos].map((logo, index) => (
              <img
                key={index}
                src={logo.src}
                alt={logo.name}
                className="flex-shrink-0 h-8 sm:h-10 w-auto mx-6 sm:mx-10 object-contain"
              />
            ))}
          </div>
        </div>
      </section>

      {/* Everything You Need Section */}
      <section className="py-10 sm:py-16 md:py-24 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center max-w-6xl mx-auto">
            {/* Left Column - Text Content */}
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-6 sm:mb-8 leading-tight">
                Everything You Need to Close Brand Deals.
                <br />
                <span className="text-[#FC4C03]">One Platform.</span>
              </h2>

              <p className="text-gray-500 text-lg mb-4">You don't need:</p>

              <div className="space-y-3 mb-8">
                {["Multiple tools", "Spreadsheets", "Manual follow-ups", "Guessing who to contact"].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                      <X className="h-4 w-4 text-red-500" />
                    </div>
                    <span className="text-gray-400 line-through">{item}</span>
                  </div>
                ))}
              </div>

              <div className="bg-[#FC4C03] rounded-2xl p-5 inline-flex items-center gap-3">
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Check className="h-5 w-5 text-white" />
                </div>
                <span className="text-white font-semibold text-lg">Pittch replaces all of it.</span>
              </div>
            </div>

            {/* Right Column - Dashboard Mockup */}
            <div className="relative">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-lg p-6 transform rotate-1 hover:rotate-0 transition-transform">
                {/* Card Header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg">Beauty & Cosmetics Campaign</h3>
                    <p className="text-gray-500 text-sm">Track all your outreach in one place</p>
                  </div>
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-3 py-1 rounded-full">
                    Active
                  </span>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-gray-900">12,760</p>
                    <p className="text-xs text-gray-500">Brands Found</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-gray-900">110</p>
                    <p className="text-xs text-gray-500">Emails Sent</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-gray-900">30</p>
                    <p className="text-xs text-gray-500">Responses</p>
                  </div>
                </div>

                {/* Target Brands */}
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">Target Brands</p>
                  <div className="space-y-2">
                    {[
                      {
                        name: "Elizabeth Arden",
                        status: "Closed",
                        statusColor: "bg-green-100 text-green-700",
                        initials: "EA",
                        logoBg: "bg-[#C41E3A]",
                        logoText: "text-white",
                      },
                      {
                        name: "Pourri",
                        status: "Contacted",
                        statusColor: "bg-amber-100 text-amber-700",
                        initials: "P",
                        logoBg: "bg-[#7CB342]",
                        logoText: "text-white",
                      },
                      {
                        name: "MAC Cosmetics",
                        status: "Lead",
                        statusColor: "bg-blue-100 text-blue-700",
                        initials: "MAC",
                        logoBg: "bg-black",
                        logoText: "text-white",
                      },
                    ].map((brand, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 ${brand.logoBg} rounded-lg flex items-center justify-center flex-shrink-0`}
                          >
                            <span className={`${brand.logoText} font-bold text-[10px]`}>{brand.initials}</span>
                          </div>
                          <span className="text-gray-800 font-medium text-sm">{brand.name}</span>
                        </div>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${brand.statusColor}`}>
                          {brand.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Meet Millie Section */}
      <section id="meet-millie" className="py-10 sm:py-16 md:py-24 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-[#FFF4EE] text-[#FC4C03] rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium mb-6 sm:mb-8">
            <Wand2 className="h-4 w-4" />
            Meet Your AI Partner
          </div>

          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start max-w-6xl mx-auto">
            {/* Left side - Text and features */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                <img
                  src={millieAvatar}
                  alt="Millie AI"
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-[#FC4C03] flex-shrink-0"
                />
                <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-bold text-gray-900 leading-tight">
                  Meet Millie. Your AI Strategist & Creative Director.
                </h2>
              </div>
              <p className="text-sm sm:text-base md:text-lg text-gray-600 mb-6 sm:mb-8 md:mb-10 leading-relaxed">
                Millie is not just a chatbot. She's the first AI built{" "}
                <em className="font-medium text-gray-900">specifically</em> for UGC creators. Your brutally honest,
                industry-trained AI strategist leading the entire process.
              </p>

              {/* Features grid - 2 columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
                {[
                  { icon: Search, text: "Finds high-paying brands for you" },
                  { icon: FileText, text: "Writes your pitches" },
                  { icon: Receipt, text: "Negotiates your rates" },
                  { icon: FileCheck, text: "Analyzes contracts" },
                  { icon: Lightbulb, text: "Breaks down creative briefs" },
                  { icon: Calculator, text: "Handles payment follow-up" },
                ].map((feature, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 sm:gap-3 bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 border border-gray-100"
                  >
                    <feature.icon className="h-4 w-4 sm:h-5 sm:w-5 text-[#FC4C03] flex-shrink-0" />
                    <span className="text-gray-800 font-medium text-xs sm:text-sm">{feature.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right side - Chat mockup */}
            <div
              onClick={() => navigate("/millie")}
              className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
            >
              {/* Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-[#FC4C03] flex items-center justify-center">
                  <span className="text-white font-bold text-lg">M</span>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Millie</p>
                  <p className="text-sm">
                    <span className="text-emerald-500">● Online</span>
                    <span className="text-gray-500"> • Ready to help</span>
                  </p>
                </div>
              </div>

              {/* Chat messages */}
              <div className="space-y-4 mb-4">
                {/* User message */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0"></div>
                  <div className="bg-gray-100 rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
                    <p className="text-gray-800 text-sm">I got offered $150 for 3 videos. Is that fair?</p>
                  </div>
                </div>

                {/* Millie response */}
                <div className="flex items-start gap-3 justify-end">
                  <div className="bg-[#FC4C03] rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%]">
                    <p className="text-white text-sm">
                      <span className="font-bold">Absolutely not.</span> Based on industry rates, your engagement, and
                      the deliverables, you should be asking for at least <span className="font-bold">$450-600</span>.
                      Here's your counter offer script...
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#FC4C03] flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-xs">M</span>
                  </div>
                </div>

                {/* User response */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0"></div>
                  <div className="bg-gray-100 rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
                    <p className="text-gray-800 text-sm">Wow, that's way more confident. Thank you!</p>
                  </div>
                </div>
              </div>

              {/* Input field */}
              <div className="flex items-center gap-2 bg-gray-50 rounded-full px-4 py-3 border border-gray-200">
                <input
                  type="text"
                  placeholder="Ask Millie anything..."
                  className="flex-1 bg-transparent text-sm text-gray-600 placeholder:text-gray-400 outline-none pointer-events-none"
                  readOnly
                />
                <button className="w-8 h-8 rounded-full bg-[#FC4C03] flex items-center justify-center pointer-events-none">
                  <Wand2 className="h-4 w-4 text-white" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Decision-Maker Emails Section */}
      <section className="py-10 sm:py-16 md:py-28 bg-gray-100">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-16 items-center max-w-6xl mx-auto">
            {/* Left Column - Text Content */}
            <div className="order-1 lg:order-1">
              <span className="text-[#FC4C03] font-semibold text-sm sm:text-base mb-3 block">
                No more info@brand.com
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
                Verified Decision-Maker Emails
              </h2>
              <p className="text-gray-600 text-base sm:text-lg mb-6">
                Pittch gives you direct access to the people who actually hire creators, including:
              </p>

              {/* Bullet List */}
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] flex-shrink-0"></span>
                  <span className="text-gray-700 text-base sm:text-lg">Partnerships Managers</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] flex-shrink-0"></span>
                  <span className="text-gray-700 text-base sm:text-lg">Influencer Marketing Leads</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] flex-shrink-0"></span>
                  <span className="text-gray-700 text-base sm:text-lg">Brand Marketing Managers</span>
                </li>
              </ul>

              {/* Green Callout Box */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5">
                <p className="text-gray-700 text-sm sm:text-base">
                  <span className="text-emerald-600 font-semibold">Result:</span> Higher open rates. More replies. Real
                  conversations.
                </p>
              </div>
            </div>

            {/* Right Column - Dashboard Mockup */}
            <div className="order-2 lg:order-2">
              <div className="relative">
                {/* Browser Frame */}
                <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200 transform lg:rotate-1 hover:rotate-0 transition-transform duration-300">
                  {/* Browser Header */}
                  <div className="bg-gray-100 px-4 py-3 flex items-center gap-2 border-b border-gray-200">
                    <div className="flex gap-1.5">
                      <div className="w-3 h-3 rounded-full bg-red-400"></div>
                      <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                      <div className="w-3 h-3 rounded-full bg-green-400"></div>
                    </div>
                    <div className="flex-1 mx-4">
                      <div className="bg-white rounded-md px-3 py-1.5 text-xs text-gray-500 text-center">
                        pittch.ai/campaigns
                      </div>
                    </div>
                  </div>

                  {/* Dashboard Content */}
                  <div className="p-4 sm:p-6 bg-gray-50">
                    {/* Campaign Header */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-pink-100 flex items-center justify-center">
                          <span className="text-pink-500 text-sm">💄</span>
                        </div>
                        <span className="font-semibold text-gray-900 text-sm sm:text-base">
                          Beauty & Cosmetics brands
                        </span>
                      </div>
                      <button className="bg-[#FC4C03] text-white text-xs sm:text-sm px-3 sm:px-4 py-2 rounded-lg font-medium">
                        Send Pitch
                      </button>
                    </div>

                    {/* Stats Cards */}
                    <div className="grid grid-cols-4 gap-2 sm:gap-3 mb-4">
                      <div className="bg-white rounded-lg p-1.5 sm:p-3 text-center border border-gray-100 min-w-0">
                        <p className="text-base sm:text-xl font-bold text-gray-900">
                          <AnimatedCounter end={12760} duration={1800} />
                        </p>
                        <p className="text-[8px] sm:text-xs text-gray-500 whitespace-nowrap">Brands</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900">
                          <AnimatedCounter end={110} duration={1200} />
                        </p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Emails Sent</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900">
                          <AnimatedCounter end={30} duration={800} />
                        </p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Responses</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900">
                          <AnimatedCounter end={12} duration={800} />
                        </p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Deals Won</p>
                      </div>
                    </div>

                    {/* Target Brands List */}
                    <div className="bg-white rounded-lg border border-gray-100 overflow-hidden">
                      <div className="px-3 sm:px-4 py-2 border-b border-gray-100">
                        <span className="text-xs font-medium text-gray-500">Target Brands</span>
                      </div>
                      <div className="divide-y divide-gray-100">
                        <div className="px-3 sm:px-4 py-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-400 to-red-600 flex items-center justify-center">
                              <span className="text-white text-xs font-bold">EA</span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 text-sm">Elizabeth Arden</p>
                              <p className="text-xs text-gray-500">sarah.johnson@elizabetharden.com</p>
                            </div>
                          </div>
                          <span className="text-xs text-emerald-500 font-medium">Verified ✓</span>
                        </div>
                        <div className="px-3 sm:px-4 py-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center">
                              <span className="text-white text-xs font-bold">P</span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 text-sm">Pourri</p>
                              <p className="text-xs text-gray-500">mike.chen@pourri.com</p>
                            </div>
                          </div>
                          <span className="text-xs text-emerald-500 font-medium">Verified ✓</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Automated Email Sequencing Section */}
      <section className="py-10 sm:py-16 md:py-28 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center max-w-6xl mx-auto">
            {/* Left Column - Text Content */}
            <div className="order-1 lg:order-2">
              <span className="text-[#FC4C03] font-semibold text-sm sm:text-base mb-3 block">
                Most creators fail because they don't follow up
              </span>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
                Automated Email Sequencing & Follow-Ups
              </h2>
              <p className="text-base sm:text-lg text-gray-600 mb-6 sm:mb-8">Pittch fixes that.</p>

              <ul className="space-y-3 sm:space-y-4 mb-6 sm:mb-8">
                <li className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] mt-2 flex-shrink-0"></span>
                  <span className="text-gray-700 text-sm sm:text-base">Set multi-step follow-up sequences</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] mt-2 flex-shrink-0"></span>
                  <span className="text-gray-700 text-sm sm:text-base">
                    Automatically re-email brands that don't respond
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#FC4C03] mt-2 flex-shrink-0"></span>
                  <span className="text-gray-700 text-sm sm:text-base">Stay top-of-mind without being annoying</span>
                </li>
              </ul>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5">
                <p className="text-emerald-700 font-medium text-sm sm:text-base">
                  <span className="text-emerald-600 font-semibold">Result:</span> More replies without manual work.
                </p>
              </div>
            </div>

            {/* Right Column - Email Sequence Mockup */}
            <div className="order-2 lg:order-1">
              <div className="relative">
                {/* Browser Frame */}
                <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200 transform lg:rotate-1 hover:rotate-0 transition-transform duration-300">
                  {/* Browser Header */}
                  <div className="bg-gray-100 px-3 sm:px-4 py-2 sm:py-3 flex items-center gap-2 border-b border-gray-200">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-400"></div>
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-yellow-400"></div>
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-green-400"></div>
                    </div>
                    <div className="flex-1 ml-2 sm:ml-4">
                      <div className="bg-white rounded-lg px-2 sm:px-3 py-1 text-xs text-gray-500 max-w-[200px] sm:max-w-xs truncate">
                        pittch.ai/campaigns/email-sequence
                      </div>
                    </div>
                  </div>

                  {/* Email Sequence Content */}
                  <div className="p-4 sm:p-6 bg-gray-50">
                    {/* Campaign Header */}
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-sm sm:text-base font-semibold text-gray-900">Glossier Campaign</h4>
                        <p className="text-xs text-gray-500">3-email sequence • Auto follow-up enabled</p>
                      </div>
                      <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full text-xs font-medium">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                        Active
                      </div>
                    </div>

                    {/* Email Sequence Timeline */}
                    <div className="space-y-3">
                      {/* Email 1 - Sent */}
                      <div className="relative flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div className="w-0.5 h-full bg-emerald-300 mt-1"></div>
                        </div>
                        <div className="flex-1 bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-gray-900">Initial Pitch</span>
                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Check className="w-3 h-3" /> Sent
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">
                            Hi Sarah, I'd love to collaborate with Glossier...
                          </p>
                          <p className="text-[10px] text-gray-400 mt-1">Dec 20, 2024 • 9:00 AM</p>
                        </div>
                      </div>

                      {/* Follow-up 1 - Sent */}
                      <div className="relative flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            <RefreshCw className="w-4 h-4" />
                          </div>
                          <div className="w-0.5 h-full bg-blue-300 mt-1"></div>
                        </div>
                        <div className="flex-1 bg-white rounded-lg p-3 border border-gray-200 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-gray-900">Follow-up #1</span>
                            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Check className="w-3 h-3" /> Sent
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">
                            Just wanted to follow up on my previous email...
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] text-gray-400">Dec 23, 2024 • 9:00 AM</p>
                            <span className="text-[10px] text-blue-500 font-medium">+3 days</span>
                          </div>
                        </div>
                      </div>

                      {/* Follow-up 2 - Scheduled */}
                      <div className="relative flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            <Clock className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="flex-1 bg-white rounded-lg p-3 border border-blue-200 shadow-sm border-dashed">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-gray-900">Follow-up #2</span>
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Scheduled
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">I know you're busy! Just a quick check-in...</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] text-gray-400">Dec 28, 2024 • 9:00 AM</p>
                            <span className="text-[10px] text-blue-500 font-medium">+5 days</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Stats Footer */}
                    <div className="mt-4 pt-3 border-t border-gray-200 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <p className="text-sm font-bold text-gray-900">100%</p>
                          <p className="text-[10px] text-gray-500">Open Rate</p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-bold text-[#FC4C03]">67%</p>
                          <p className="text-[10px] text-gray-500">Reply Rate</p>
                        </div>
                      </div>
                      <div className="text-xs text-gray-500 flex items-center gap-1">
                        <RefreshCw className="w-3 h-3" />
                        Auto-sending
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Badge */}
                <div className="absolute -bottom-3 -left-3 sm:-bottom-4 sm:-left-4 bg-[#FC4C03] text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-sm font-medium shadow-lg">
                  Automated Sequences
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scrolling Text Testimonials */}
      <section className="py-16 overflow-hidden bg-gray-100">
        <div className="max-w-7xl mx-auto px-4 mb-10">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-center text-gray-900">
            Creators trust & love Pittch
          </h2>
        </div>
        <div className="relative">
          <div className="flex animate-scroll-left">
            {[...textTestimonials, ...textTestimonials].map((testimonial, index) => (
              <div key={index} className="flex-shrink-0 mx-3 w-80 sm:w-96 p-6 sm:p-8 bg-white rounded-2xl relative border border-gray-200">
                {/* Decorative dots */}
                <div className="absolute top-3 left-3 flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                </div>
                <div className="absolute top-3 right-3 flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                </div>
                <div className="absolute bottom-3 left-3 flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                </div>
                <div className="absolute bottom-3 right-3 flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-200" />
                </div>

                {/* Profile image with decorative elements */}
                <div className="flex flex-col items-center mb-4">
                  <div className="relative">
                    <img 
                      src={testimonial.image} 
                      alt={testimonial.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-gray-100"
                    />
                    {/* Decorative connecting dots */}
                    <div className="absolute -left-3 top-1/2 -translate-y-1/2 flex gap-0.5">
                      <div className="w-1 h-1 rounded-full bg-gray-300" />
                      <div className="w-1 h-1 rounded-full bg-gray-300" />
                    </div>
                    <div className="absolute -right-3 top-1/2 -translate-y-1/2 flex gap-0.5">
                      <div className="w-1 h-1 rounded-full bg-gray-300" />
                      <div className="w-1 h-1 rounded-full bg-gray-300" />
                    </div>
                  </div>
                </div>

                <p className="text-center text-sm sm:text-base text-gray-900 leading-relaxed mb-4">"{testimonial.quote}"</p>
                <div className="text-center">
                  <p className="text-sm font-medium text-gray-900">{testimonial.name}</p>
                  <p className="text-xs text-gray-500">{testimonial.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="pt-6 sm:pt-10 md:pt-14 pb-12 sm:pb-20 md:pb-28 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-8 sm:mb-12">
            {/* Promotional Chip */}
            <div className="inline-flex items-center gap-2 bg-[#FFF5F0] border border-[#FC4C03]/20 rounded-full px-4 py-2 mb-4">
              <span className="text-base">🎉</span>
              <span className="text-sm font-medium text-[#FC4C03]">
                20% off your first month with code <span className="font-bold">BRANDDEALS</span>
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
              Simple, transparent pricing
            </h2>
            <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto mb-6 sm:mb-8 px-4">
              Choose the plan that works best for your creator business
            </p>

            {/* Billing toggle */}
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <span
                className={`text-xs sm:text-sm font-medium ${billingInterval === "monthly" ? "text-gray-900" : "text-gray-500"}`}
              >
                Monthly
              </span>
              <button
                onClick={() => setBillingInterval(billingInterval === "monthly" ? "annual" : "monthly")}
                className={`relative w-12 sm:w-14 h-6 sm:h-7 rounded-full transition-colors ${billingInterval === "annual" ? "bg-[#FC4C03]" : "bg-gray-300"}`}
              >
                <div
                  className={`absolute top-0.5 sm:top-1 w-5 h-5 rounded-full bg-white transition-transform ${billingInterval === "annual" ? "translate-x-6 sm:translate-x-8" : "translate-x-0.5 sm:translate-x-1"}`}
                />
              </button>
              <span
                className={`text-xs sm:text-sm font-medium ${billingInterval === "annual" ? "text-gray-900" : "text-gray-500"}`}
              >
                Annual <span className="text-emerald-500 ml-1">Save 30%</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto">
            <PricingCard
              name="Growth"
              tagline="Everything you need to start landing brand deals with AI."
              monthlyPrice={35}
              annualMonthlyPrice={24.5}
              annualTotalPrice={294}
              annualSavings={126}
              billingInterval={billingInterval}
              features={growthFeatures}
              limits={growthLimits}
              onGetStarted={() => navigate("/onboarding?fresh=true")}
              variant="outline"
              promoPrice={billingInterval === "monthly" ? 28 : 294}
              promoLabel={billingInterval === "monthly" ? "20% off" : "30% off"}
              promoNote={
                billingInterval === "monthly"
                  ? "for your first month, then $35/mo"
                  : "Save 30% vs monthly"
              }
            />

            <PricingCard
              name="Pro"
              tagline="Scale your brand partnerships with advanced automation."
              monthlyPrice={95}
              annualMonthlyPrice={66.5}
              annualTotalPrice={798}
              annualSavings={342}
              billingInterval={billingInterval}
              features={proFeatures}
              limits={proLimits}
              isPopular
              onGetStarted={() => navigate("/onboarding?fresh=true")}
              variant="primary"
              promoPrice={billingInterval === "monthly" ? 76 : 798}
              promoLabel={billingInterval === "monthly" ? "20% off" : "30% off"}
              promoNote={
                billingInterval === "monthly"
                  ? "for your first month, then $95/mo"
                  : "Save 30% vs monthly"
              }
            />
          </div>

          <p className="text-center text-xs sm:text-sm text-gray-500 mt-6 sm:mt-8 max-w-2xl mx-auto px-4">
            Secure payment powered by Stripe. Cancel anytime.
          </p>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-12 sm:py-16 md:py-24 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-0">
            {/* Left Column */}
            <div>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-1" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    What is Pittch?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Pittch is an AI-powered platform built specifically for UGC creators. It helps you find brand
                    partnerships, pitch to decision-makers, negotiate better rates, and manage your entire creator
                    business — all in one place.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-2" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    How is Pittch different from a talent agency?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Unlike talent agencies that take 15-30% of your earnings, Pittch charges a flat monthly
                    subscription. You keep 100% of your brand deals, and you're always in control of your outreach and
                    negotiations.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-3" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    Can Pittch help me negotiate with brands and get better rates?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Yes! Millie, our AI assistant, analyzes contracts, suggests counter-offers, and provides negotiation
                    scripts tailored to your situation. Our Rate Calculator also helps you understand your market value.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-4" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    Does Pittch take a percentage of my brand deals?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Never. Pittch operates on a simple subscription model. You keep 100% of every deal you close — we
                    don't take commissions or hidden fees.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-5" className="border-b border-gray-200 md:border-b-0">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    How does Pittch find brand partnerships for me?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Pittch gives you access to 100K+ verified decision-maker emails across 100K+ brands. You can filter
                    by industry, company size, and more to find the perfect brand matches for your content.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>

            {/* Right Column */}
            <div>
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="item-6" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    What kinds of brands does Pittch work with?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Our database includes brands across all major categories — beauty, fashion, tech, food & beverage,
                    fitness, home goods, and many more. From startups to Fortune 500 companies.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-7" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    Can Pittch help me automate follow-ups with brands that don't reply?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Absolutely. Our multi-step email sequences automatically follow up with brands who haven't
                    responded, increasing your response rates without any extra effort on your part.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-8" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    Does Pittch only work with Gmail?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Currently, Pittch integrates with Gmail for sending automated email sequences. We're working on
                    adding support for other email providers soon.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-9" className="border-b border-gray-200">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    How does Pittch know my brand/niche?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    During onboarding, you tell us about your content style, niche, and target industries. Millie uses
                    this information to personalize recommendations and help you find the best-fit brands.
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="item-10" className="border-b-0">
                  <AccordionTrigger
                    hideChevron
                    className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                  >
                    What does Pittch cost?
                    <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 pb-6">
                    Pittch offers two plans: Growth at $35/month and Pro at $95/month. Save 30% with annual billing.
                    Both plans include access to our brand database, AI tools, and Millie. Use code BRANDDEALS for 20%
                    off your first month on monthly plans!
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-6 sm:py-10 md:py-16 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#1F2937] via-[#111827] to-[#1F2937] px-4 sm:px-8 py-8 sm:py-16 md:py-24 text-center">
            {/* Gradient overlay effects */}
            <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 via-transparent to-orange-500/10 pointer-events-none"></div>

            <h2 className="text-xl sm:text-2xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-6 relative z-10 leading-tight px-2">
              Ready to stop guessing and start
              <br className="hidden sm:block" /> getting paid?
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-gray-400 mb-5 sm:mb-10 max-w-2xl mx-auto relative z-10 px-2">
              Pittch is the future of creator business — and you're early. Join thousands of creators already
              transforming their UGC careers.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 relative z-10">
              <button
                onClick={() => navigate("/onboarding")}
                className="flex items-center gap-2 bg-[#FC4C03] hover:bg-[#E04503] text-white rounded-full px-6 sm:px-8 py-3 sm:py-4 transition-all hover:shadow-lg font-semibold text-sm sm:text-lg w-full sm:w-auto justify-center min-h-[48px] touch-manipulation"
              >
                Get Started
              </button>
              <button
                onClick={() => setVideoModalOpen(true)}
                className="flex items-center gap-2 text-white font-medium hover:text-gray-300 transition-colors text-sm sm:text-base min-h-[44px] touch-manipulation"
              >
                Learn More
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-6 sm:mt-8 relative z-10">
              No credit card required • Cancel anytime
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 sm:py-12 md:py-16 bg-white border-t border-gray-200">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 md:gap-12 mb-6 sm:mb-12">
            {/* Logo and tagline */}
            <div className="col-span-2 sm:col-span-2 md:col-span-1">
              <button
                onClick={() => {
                  if (location.pathname === "/") {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  } else {
                    navigate("/");
                    setTimeout(() => {
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }, 100);
                  }
                }}
                className="cursor-pointer"
                aria-label="Go to homepage"
              >
                <Logo size="md" />
              </button>
              <p className="text-gray-500 mt-4 text-xs sm:text-sm">The AI Powerhouse Built for UGC Creators.</p>

              {/* Social icons */}
              <div className="flex gap-2 sm:gap-3 mt-4 sm:mt-6">
                <a
                  href={import.meta.env.VITE_SOCIAL_X_URL || "https://x.com/Pittch_AI"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a
                  href="https://www.instagram.com/pittch.ai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a>
                <a
                  href={import.meta.env.VITE_SOCIAL_TIKTOK_URL || "https://www.tiktok.com/@pittch.ai"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Product links */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3 sm:mb-4 text-sm sm:text-base">Product</h4>
              <nav className="flex flex-col gap-2 sm:gap-3">
                <a href="#features" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Features
                </a>
                <a href="#pricing" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Pricing
                </a>
                <a
                  href="#meet-millie"
                  className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm"
                >
                  Meet Millie
                </a>
                <Link to="/portfolio/signup" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Free Portfolio
                </Link>
              </nav>
            </div>

            {/* Resources links */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3 sm:mb-4 text-sm sm:text-base">Resources</h4>
              <nav className="flex flex-col gap-2 sm:gap-3">
                <Link to="/blog" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Blog
                </Link>
                <Link to="/contact" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Creator Guides
                </Link>
                <Link to="/contact" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Help Center
                </Link>
              </nav>
            </div>

            {/* Company links */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-3 sm:mb-4 text-sm sm:text-base">Company</h4>
              <nav className="flex flex-col gap-2 sm:gap-3">
                <Link to="/privacy" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Privacy
                </Link>
                <Link to="/terms" className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm">
                  Terms
                </Link>
                <Link
                  to="/affiliate"
                  className="text-gray-500 hover:text-gray-900 transition-colors text-xs sm:text-sm"
                >
                  Affiliate Program
                </Link>
              </nav>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6 sm:pt-8">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-4">
              <p className="text-gray-400 text-xs sm:text-sm">© 2025 Pittch. All rights reserved.</p>
              <p className="text-gray-400 text-xs sm:text-sm flex items-center gap-1">
                Made with <span className="text-red-500">❤️</span> for UGC Creators
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Video Modal */}
      {videoModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setVideoModalOpen(false)}
        >
          <div className="relative w-full max-w-4xl flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            {/* Close button */}
            <button
              onClick={() => setVideoModalOpen(false)}
              className="absolute -top-12 right-0 z-10 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              aria-label="Close video"
            >
              <X className="h-5 w-5 text-white" />
            </button>

            {/* Self-hosted Video Player */}
            <div className="w-full overflow-hidden shadow-2xl">
              <LandingVideo autoPlay />
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default Landing;
