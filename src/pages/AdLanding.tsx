import { useState, useEffect, useRef } from "react";
import { captureUtmParams } from "@/lib/utm-tracking";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Search,
  Mail,
  X,
  Check,
  ChevronRight,
  Loader2,
  Zap,
  Waypoints,
  RefreshCw,
  LayoutGrid,
  Lightbulb,
  Calendar,
  Wand2,
  FileText,
  Receipt,
  FileCheck,
  Video,
  MessageSquare,
  Calculator,
  AlertTriangle,
  Clock,
  Plus,
  ArrowRight,
  Star,
  TrendingUp,
  DollarSign,
} from "lucide-react";
import Logo from "@/components/Logo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import millieAvatar from "@/assets/millie-avatar.png";
import AnimatedCounter from "@/components/AnimatedCounter";
import { PricingCard, growthFeatures, growthLimits, proFeatures, proLimits } from "@/components/pricing/PricingCard";
import { PLANS } from "@/config/pricing";
import { LandingVideo } from "@/components/LandingVideo";

// Brand logo imports
import cookUnityLogo from "@/assets/brands/cookunity.png";
import helloFreshLogo from "@/assets/brands/hellofresh.png";
import hiltonLogo from "@/assets/brands/hilton.png";
import nordstromLogo from "@/assets/brands/nordstrom.png";
import aloLogo from "@/assets/brands/alo.png";
import doseOfColorsLogo from "@/assets/brands/dose-of-colors.png";
import kateSpadeLogo from "@/assets/brands/kate-spade.jpg";
import massimoDuttiLogo from "@/assets/brands/massimo-dutti.png";
import poppiLogo from "@/assets/brands/poppi.webp";
import revolveLogo from "@/assets/brands/revolve.png";

// Brand logos for scroller
const brandLogos = [
  { name: "CookUnity", src: cookUnityLogo },
  { name: "HelloFresh", src: helloFreshLogo },
  { name: "Hilton Grand Vacations", src: hiltonLogo },
  { name: "Nordstrom", src: nordstromLogo },
  { name: "Alo Yoga", src: aloLogo },
  { name: "Dose of Colors", src: doseOfColorsLogo },
  { name: "Kate Spade", src: kateSpadeLogo },
  { name: "Massimo Dutti", src: massimoDuttiLogo },
  { name: "Poppi", src: poppiLogo },
  { name: "Revolve", src: revolveLogo },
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

// FAQ items - expanded for 2-column layout
const faqItems = [
  {
    question: "What is Pittch?",
    answer: "Pittch is an AI-powered platform built specifically for UGC creators. It helps you find brand partnerships, pitch to decision-makers, negotiate better rates, and manage your entire creator business — all in one place.",
  },
  {
    question: "How is Pittch different from a talent agency?",
    answer: "Unlike talent agencies that take 15-30% of your earnings, Pittch charges a flat monthly subscription. You keep 100% of your brand deals, and you're always in control of your outreach and negotiations.",
  },
  {
    question: "Can Pittch help me negotiate with brands?",
    answer: "Yes! Millie, our AI assistant, analyzes contracts, suggests counter-offers, and provides negotiation scripts tailored to your situation. Our Rate Calculator also helps you understand your market value.",
  },
  {
    question: "Does Pittch take a percentage of my deals?",
    answer: "Never. Pittch operates on a simple subscription model. You keep 100% of every deal you close — we don't take commissions or hidden fees.",
  },
  {
    question: "How does Pittch find brand partnerships?",
    answer: "Pittch gives you access to 100K+ verified decision-maker emails across 100,000+ brands. You can filter by industry, company size, and more to find the perfect brand matches for your content.",
  },
  {
    question: "What kinds of brands does Pittch work with?",
    answer: "Our database includes brands across all major categories: beauty, fashion, tech, food & beverage, fitness, home goods, and many more. From startups to Fortune 500 companies.",
  },
  {
    question: "Can Pittch automate follow-ups?",
    answer: "Absolutely. Our multi-step email sequences automatically follow up with brands who haven't responded, increasing your response rates without any extra effort on your part.",
  },
  {
    question: "Does Pittch only work with Gmail?",
    answer: "Currently, Pittch integrates with Gmail for sending automated email sequences. We're working on adding support for other email providers soon.",
  },
  {
    question: "Is Pittch only for big creators?",
    answer: "No. Pittch works for beginners and experienced creators. You don't need a large following.",
  },
];

// Features for pricing
// Starter plan features for the pricing cards
const starterPricingFeatures = [
  "Brand discovery",
  "100K+ decision-maker emails",
  "AI pitch writing",
  "Automated follow-ups",
  "AI rate & negotiation support",
  "Deal + payment tracking",
];

// Starter Growth limits for display
const starterGrowthLimits = [
  { label: "verified brand contacts", value: "1,000" },
  { label: "AI credits", value: "500" },
];

// Starter Pro limits for display
const starterProLimits = [
  { label: "verified brand contacts", value: "3,000" },
  { label: "AI credits", value: "1,500" },
];

export default function AdLanding() {
  const navigate = useNavigate();
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [isLoading, setIsLoading] = useState<string | null>(null); // Track which plan is loading
  const heroRef = useRef<HTMLDivElement>(null);

  // Capture UTM params on page load
  useEffect(() => {
    captureUtmParams();
  }, []);

  // Sticky CTA bar visibility
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0 }
    );

    if (heroRef.current) {
      observer.observe(heroRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const handleStartTrial = async (plan: 'starter_growth' | 'starter_pro') => {
    setIsLoading(plan);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        // Not logged in - go to starter onboarding
        navigate('/starter-onboarding');
        return;
      }

      // Already logged in - check if onboarding is completed
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("id", session.user.id)
        .maybeSingle();
      
      if (!profile?.onboarding_completed) {
        // Onboarding not complete - send to starter onboarding
        navigate('/starter-onboarding');
        return;
      }

      // Onboarding complete - PLG: redirect to brands dashboard (no checkout)
      navigate('/brands');
    } catch (err) {
      console.error("Navigation error:", err);
      // Fallback to onboarding
      navigate('/starter-onboarding');
    } finally {
      setIsLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-white overflow-x-hidden w-full max-w-[100vw]">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <Logo size="md" />
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                Features
              </a>
              <a href="#millie" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                Meet Millie
              </a>
              <a href="#pricing" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                Pricing
              </a>
            </div>
            <div className="flex items-center gap-4">
              <a href="/auth" className="hidden sm:block text-gray-600 hover:text-gray-900 font-medium transition-colors">
                Login
              </a>
              <Button onClick={() => handleStartTrial('starter_growth')} className="rounded-full bg-[#FC4C03] hover:bg-[#E04503]">
                Get Started Free
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section ref={heroRef} className="pt-24 pb-6 sm:pt-28 sm:pb-8 md:pt-32 md:pb-12 overflow-hidden">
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
              Pitch & Close More
              <br />
              <span className="relative inline-block">
                Brand Deals
                <svg
                  className="absolute -bottom-2 left-0 w-full"
                  viewBox="0 0 300 12"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M2 8C50 3 100 2 150 6C200 10 250 8 298 4"
                    stroke="#FC4C03"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>{" "}
              With AI
            </h1>

            <p className="text-lg md:text-xl text-gray-500 mb-10 max-w-2xl mx-auto leading-relaxed">
              Built for UGC Creators & Influencers. Find the right contacts with 100K+ verified decision-maker emails, land high paying brand deals and get paid faster.
            </p>

            {/* Self-hosted Video */}
            <div className="max-w-3xl mx-auto mb-8">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl">
                <LandingVideo />
              </div>
            </div>

            <button
              onClick={() => handleStartTrial('starter_growth')}
              className="flex items-center justify-center gap-2 bg-[#FC4C03] hover:bg-[#E04503] text-white rounded-full px-6 sm:px-8 py-4 min-h-[48px] transition-all hover:shadow-lg font-medium text-base sm:text-lg mx-auto touch-manipulation"
            >
              Get Started Free
              <ChevronRight className="h-5 w-5" />
            </button>
            <p className="text-sm text-gray-500 mt-3">
              Join 4,900+ creators already using Pittch
            </p>
          </div>

        </div>
      </section>

      {/* Your UGC Deal Flow, Automated Section */}
      <section className="py-12 sm:py-16 md:py-20 bg-[#FAF6F3]">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
              Your UGC Deal Flow, Automated.
            </h2>
            <p className="text-base sm:text-lg text-gray-500 px-4">
              Pittch streamlines your entire outreach process, from discovery to cash in hand.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 max-w-6xl mx-auto">
            {[
              { icon: Lightbulb, title: "Discover Brands", description: "Browse through our database of 100K+ decision maker emails at top brands" },
              { icon: TrendingUp, title: "Craft Pitches", description: "Generate personalized, high-converting pitches that grab attention and land responses." },
              { icon: DollarSign, title: "Negotiate & Close", description: "Use Millie, your AI negotiation coach, to secure the best rates and terms for every deal." },
              { icon: Calendar, title: "Manage & Get Paid", description: "Track your campaigns, manage deliverables, and get paid on time with built-in invoicing." },
            ].map((feature, i) => (
              <div key={i} className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-200 shadow-sm">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-[#FC4C03] flex items-center justify-center mb-3 sm:mb-4">
                  <feature.icon className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                </div>
                <h3 className="text-sm sm:text-lg font-semibold text-gray-900 mb-1 sm:mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-xs sm:text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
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
      <section className="py-10 sm:py-16 md:py-24 bg-gray-100">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center max-w-6xl mx-auto">
            <div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 mb-6 sm:mb-8 leading-tight">
                Everything You Need to Close UGC Deals.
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

            <div className="relative">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-lg p-6 transform rotate-1 hover:rotate-0 transition-transform">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg">Beauty & Cosmetics Campaign</h3>
                    <p className="text-gray-500 text-sm">Track all your outreach in one place</p>
                  </div>
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-3 py-1 rounded-full">
                    Active
                  </span>
                </div>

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

                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">Target Brands</p>
                  <div className="space-y-2">
                    {[
                      { name: "Elizabeth Arden", status: "Closed", statusColor: "bg-green-100 text-green-700", initials: "EA", logoBg: "bg-[#C41E3A]" },
                      { name: "Pourri", status: "Contacted", statusColor: "bg-amber-100 text-amber-700", initials: "P", logoBg: "bg-[#7CB342]" },
                      { name: "MAC Cosmetics", status: "Lead", statusColor: "bg-blue-100 text-blue-700", initials: "MAC", logoBg: "bg-black" },
                    ].map((brand, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 ${brand.logoBg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                            <span className="text-white font-bold text-[10px]">{brand.initials}</span>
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
      <section id="millie" className="py-10 sm:py-16 md:py-24 bg-white scroll-mt-20">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="inline-flex items-center gap-2 bg-[#FFF4EE] text-[#FC4C03] rounded-full px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium mb-6 sm:mb-8">
            <Wand2 className="h-4 w-4" />
            Meet Your AI Partner
          </div>

          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start max-w-6xl mx-auto">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                <img src={millieAvatar} alt="Millie AI" className="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-[#FC4C03] flex-shrink-0" />
                <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-bold text-gray-900 leading-tight">
                  Meet Millie. Your AI Strategist & Creative Director.
                </h2>
              </div>
              <p className="text-sm sm:text-base md:text-lg text-gray-600 mb-6 sm:mb-8 md:mb-10 leading-relaxed">
                Millie is not just a chatbot. She's the first AI built <em className="font-medium text-gray-900">specifically</em> for UGC creators. Your brutally honest, industry-trained AI strategist leading the entire process.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
                {[
                  { icon: Search, text: "Finds high-paying brands for you" },
                  { icon: FileText, text: "Writes your pitches" },
                  { icon: Receipt, text: "Negotiates your rates" },
                  { icon: FileCheck, text: "Analyzes contracts" },
                  { icon: Lightbulb, text: "Breaks down creative briefs" },
                  { icon: Video, text: "Checks content for deliverable compliance" },
                  { icon: MessageSquare, text: "Coaches you through revisions" },
                  { icon: Calculator, text: "Handles payment follow-up" },
                  { icon: ArrowRight, text: "Improves your content performance" },
                  { icon: AlertTriangle, text: "Flags red flags instantly" },
                ].map((feature, i) => (
                  <div key={i} className="flex items-center gap-2 sm:gap-3 bg-white rounded-lg sm:rounded-xl p-3 sm:p-4 border border-gray-100">
                    <feature.icon className="h-4 w-4 sm:h-5 sm:w-5 text-[#FC4C03] flex-shrink-0" />
                    <span className="text-gray-800 font-medium text-xs sm:text-sm">{feature.text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200 shadow-sm">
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

              <div className="space-y-4 mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0"></div>
                  <div className="bg-gray-100 rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
                    <p className="text-gray-800 text-sm">I got offered $150 for 3 videos. Is that fair?</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 justify-end">
                  <div className="bg-[#FC4C03] rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%]">
                    <p className="text-white text-sm">
                      <span className="font-bold">Absolutely not.</span> Based on industry rates, your engagement, and the deliverables, you should be asking for at least <span className="font-bold">$450-600</span>. Here's your counter offer script...
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#FC4C03] flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-xs">M</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0"></div>
                  <div className="bg-gray-100 rounded-2xl rounded-tl-md px-4 py-3 max-w-[85%]">
                    <p className="text-gray-800 text-sm">Wow, that's way more confident. Thank you!</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-gray-50 rounded-full px-4 py-3 border border-gray-200">
                <input type="text" placeholder="Ask Millie anything..." className="flex-1 bg-transparent text-sm text-gray-600 placeholder:text-gray-400 outline-none" readOnly />
                <button className="w-8 h-8 rounded-full bg-[#FC4C03] flex items-center justify-center">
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

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5">
                <p className="text-gray-700 text-sm sm:text-base">
                  <span className="text-emerald-600 font-semibold">Result:</span> Higher open rates. More replies. Real conversations.
                </p>
              </div>
            </div>

            <div className="order-2 lg:order-2">
              <div className="relative">
                <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200 transform lg:rotate-1 hover:rotate-0 transition-transform duration-300">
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

                  <div className="p-4 sm:p-6 bg-gray-50">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-pink-100 flex items-center justify-center">
                          <span className="text-pink-500 text-sm">💄</span>
                        </div>
                        <span className="font-semibold text-gray-900 text-sm sm:text-base">Beauty & Cosmetics brands</span>
                      </div>
                      <button className="bg-[#FC4C03] text-white text-xs sm:text-sm px-3 sm:px-4 py-2 rounded-lg font-medium">
                        Send Pitch
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-2 sm:gap-3 mb-4">
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900"><AnimatedCounter end={12760} duration={1800} /></p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Brands Found</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900"><AnimatedCounter end={110} duration={1200} /></p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Emails Sent</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900"><AnimatedCounter end={30} duration={800} /></p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Responses</p>
                      </div>
                      <div className="bg-white rounded-lg p-2 sm:p-3 text-center border border-gray-100">
                        <p className="text-lg sm:text-xl font-bold text-gray-900"><AnimatedCounter end={12} duration={800} /></p>
                        <p className="text-[10px] sm:text-xs text-gray-500">Deals Won</p>
                      </div>
                    </div>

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
                  <span className="text-gray-700 text-sm sm:text-base">Automatically re-email brands that don't respond</span>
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

            <div className="order-2 lg:order-1">
              <div className="relative">
                <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200 transform lg:rotate-1 hover:rotate-0 transition-transform duration-300">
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

                  <div className="p-4 sm:p-6 bg-gray-50">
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

                    <div className="space-y-3">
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
                          <p className="text-xs text-gray-500 truncate">Hi Sarah, I'd love to collaborate with Glossier...</p>
                          <p className="text-[10px] text-gray-400 mt-1">Dec 20, 2024 • 9:00 AM</p>
                        </div>
                      </div>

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
                          <p className="text-xs text-gray-500 truncate">Just wanted to follow up on my previous email...</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-[10px] text-gray-400">Dec 23, 2024 • 9:00 AM</p>
                            <span className="text-[10px] text-blue-500 font-medium">+3 days</span>
                          </div>
                        </div>
                      </div>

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
      <section id="pricing" className="py-20 px-4 bg-white scroll-mt-20">
        <div className="max-w-5xl mx-auto">

          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4 text-gray-900">Simple, Transparent Pricing</h2>
          <p className="text-center text-gray-500 mb-12 max-w-xl mx-auto">
            Choose the plan that works best for your creator business
          </p>

          {/* Two-column pricing grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Starter Growth */}
            <PricingCard
              name="Starter Growth"
              monthlyPrice={35}
              annualMonthlyPrice={35}
              annualTotalPrice={420}
              annualSavings={0}
              billingInterval="monthly"
              features={growthFeatures}
              limits={starterGrowthLimits}
              isPopular={false}
              isLoading={isLoading === 'starter_growth'}
              onGetStarted={() => handleStartTrial('starter_growth')}
              ctaText="Get Started Free"
              promoNote="Free for 3 days, then $35/mo"
            />

            {/* Starter Pro */}
            <PricingCard
              name="Starter Pro"
              monthlyPrice={95}
              annualMonthlyPrice={95}
              annualTotalPrice={1140}
              annualSavings={0}
              billingInterval="monthly"
              features={proFeatures}
              limits={starterProLimits}
              isPopular={true}
              isLoading={isLoading === 'starter_pro'}
              onGetStarted={() => handleStartTrial('starter_pro')}
              ctaText="Get Started Free"
              promoNote="Free for 3 days, then $95/mo"
            />
          </div>

          <p className="text-center text-sm text-gray-500 mt-8">
            Cancel anytime during your trial. No charge for 3 days.
          </p>
        </div>
      </section>

      {/* FAQ Section - Two Column Layout */}
      <section className="py-12 sm:py-16 md:py-24 bg-gray-100">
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
                {faqItems.slice(0, 5).map((item, index) => (
                  <AccordionItem key={index} value={`item-${index}`} className="border-b border-gray-200">
                    <AccordionTrigger
                      hideChevron
                      className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                    >
                      {item.question}
                      <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                    </AccordionTrigger>
                    <AccordionContent className="text-gray-600 pb-6">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>

            {/* Right Column */}
            <div>
              <Accordion type="single" collapsible className="w-full">
                {faqItems.slice(5, 10).map((item, index) => (
                  <AccordionItem key={index} value={`item-${index + 5}`} className="border-b border-gray-200 last:border-b-0">
                    <AccordionTrigger
                      hideChevron
                      className="py-6 text-left text-base sm:text-lg font-medium text-gray-900 hover:no-underline [&[data-state=open]>svg]:rotate-45"
                    >
                      {item.question}
                      <Plus className="h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200" />
                    </AccordionTrigger>
                    <AccordionContent className="text-gray-600 pb-6">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section - Dark Gradient */}
      <section className="py-6 sm:py-10 md:py-16 bg-white">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#1F2937] via-[#111827] to-[#1F2937] px-4 sm:px-8 py-8 sm:py-16 md:py-24 text-center">
            <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 via-transparent to-orange-500/10 pointer-events-none"></div>

            <h2 className="text-xl sm:text-2xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-6 relative z-10 leading-tight px-2">
              Ready to stop guessing and start
              <br className="hidden sm:block" /> getting paid?
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-gray-400 mb-5 sm:mb-10 max-w-2xl mx-auto relative z-10 px-2">
              Pittch is the future of creator business and you're early. Join thousands of creators already transforming their UGC careers.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 relative z-10">
              <button
                onClick={() => handleStartTrial('starter_growth')}
                className="flex items-center gap-2 bg-[#FC4C03] hover:bg-[#E04503] text-white rounded-full px-6 sm:px-8 py-3 sm:py-4 transition-all hover:shadow-lg font-semibold text-sm sm:text-lg w-full sm:w-auto justify-center min-h-[48px] touch-manipulation"
              >
                Get Started Free
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo />
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Pittch. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Sticky Mobile CTA */}
      <div
        className={`fixed bottom-0 left-0 right-0 p-4 bg-white/95 backdrop-blur-sm border-t border-gray-200 z-50 transition-transform duration-300 sm:hidden ${
          showStickyBar ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <Button
          size="lg"
          onClick={() => handleStartTrial('starter_growth')}
          className="w-full rounded-full bg-[#FC4C03] hover:bg-[#E04503]"
        >
          Get Started Free
          <ChevronRight className="ml-2 h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
