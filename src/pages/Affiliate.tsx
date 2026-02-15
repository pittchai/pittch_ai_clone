import { useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { ExternalLink, ArrowLeft } from "lucide-react";
import { PLANS } from "@/config/pricing";

const COMMISSION_RATE = 0.30;
const GROWTH_PRICE = PLANS.growth.pricing.monthly;
const PRO_PRICE = PLANS.pro.pricing.monthly;

const Affiliate = () => {
  const [growthReferrals, setGrowthReferrals] = useState(50);
  const [proReferrals, setProReferrals] = useState(50);

  const growthEarnings = growthReferrals * GROWTH_PRICE * COMMISSION_RATE;
  const proEarnings = proReferrals * PRO_PRICE * COMMISSION_RATE;
  const totalEarnings = growthEarnings + proEarnings;

  const affiliateRegisterUrl = import.meta.env.VITE_AFFILIATE_REGISTER_URL || "https://pittch.partneroapp.com/register";
  const creatorApplyUrl = import.meta.env.VITE_CREATOR_APPLY_URL || "https://forms.gle/2igtRigarGuGaRZ16";

  return (
    <>
      <Helmet>
        <title>Affiliate Program - Earn 30% Lifetime Commission | Pittch</title>
        <meta 
          name="description" 
          content="Join the Pittch Affiliate Program and earn 30% recurring commission for life. Refer creators to Pittch and unlock unlimited earning potential." 
        />
        <meta name="keywords" content="affiliate program, creator affiliate, UGC affiliate, earn money, recurring commission, Pittch affiliate" />
        <link rel="canonical" href="https://pittch.com/affiliate" />
        
        {/* Open Graph */}
        <meta property="og:title" content="Affiliate Program - Earn 30% Lifetime Commission | Pittch" />
        <meta property="og:description" content="Join the Pittch Affiliate Program and earn 30% recurring commission for life. No limit to how much you can earn." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://pittch.com/affiliate" />
        
        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Affiliate Program - Earn 30% Lifetime Commission | Pittch" />
        <meta name="twitter:description" content="Join the Pittch Affiliate Program and earn 30% recurring commission for life." />
      </Helmet>
      <div className="min-h-screen bg-white">
      {/* Back to Home */}
      <div className="max-w-6xl mx-auto px-4 pt-6">
        <Link to="/" className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Hero Section */}
      <section className="py-16 px-4 text-center max-w-4xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
          Join Our Affiliate Program and Start Earning!
        </h1>
        <p className="text-xl text-gray-600 mb-6">
          Earn <span className="text-orange-500 font-semibold">30% lifetime commission</span> on every referral
        </p>
        <p className="text-lg text-gray-500 mb-8 max-w-2xl mx-auto">
          Refer people to Pittch and earn 30% of monthly recurring income for life. There's no limit to how much you can earn.
        </p>
        <Button
          asChild
          size="lg"
          className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-6 text-lg rounded-full"
        >
          <a href={affiliateRegisterUrl} target="_blank" rel="noopener noreferrer">
            Join Affiliate Program
            <ExternalLink className="w-4 h-4 ml-2" />
          </a>
        </Button>
      </section>

      {/* Earnings Calculator Section */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-3xl p-8 md:p-12 text-white shadow-2xl">
            <h2 className="text-2xl md:text-3xl font-bold text-center mb-2">
              How much you can actually make?
            </h2>
            
            <div className="text-center my-8">
              <div className="text-5xl md:text-6xl font-bold mb-2">
                ${totalEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<span className="text-2xl md:text-3xl">/mo</span>
              </div>
              <p className="text-orange-100 text-sm">
                The calculation is based on monthly price
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 mt-10">
              {/* Growth Plan Slider */}
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">Growth Plan</h3>
                    <p className="text-orange-100 text-sm">${GROWTH_PRICE}/mo per referral</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{growthReferrals}</div>
                    <p className="text-orange-100 text-sm">referrals</p>
                  </div>
                </div>
                <Slider
                  value={[growthReferrals]}
                  onValueChange={(value) => setGrowthReferrals(value[0])}
                  max={100}
                  min={0}
                  step={1}
                  className="mb-4 [&_[data-orientation=horizontal]]:bg-white/20 [&_[role=slider]]:bg-white [&_[role=slider]]:border-0 [&_.bg-primary]:bg-white"
                />
                <div className="text-right">
                  <span className="text-sm text-orange-100">You earn: </span>
                  <span className="text-xl font-bold">
                    ${growthEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo
                  </span>
                </div>
              </div>

              {/* Pro Plan Slider */}
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">Pro Plan</h3>
                    <p className="text-orange-100 text-sm">${PRO_PRICE}/mo per referral</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{proReferrals}</div>
                    <p className="text-orange-100 text-sm">referrals</p>
                  </div>
                </div>
                <Slider
                  value={[proReferrals]}
                  onValueChange={(value) => setProReferrals(value[0])}
                  max={100}
                  min={0}
                  step={1}
                  className="mb-4 [&_[data-orientation=horizontal]]:bg-white/20 [&_[role=slider]]:bg-white [&_[role=slider]]:border-0 [&_.bg-primary]:bg-white"
                />
                <div className="text-right">
                  <span className="text-sm text-orange-100">You earn: </span>
                  <span className="text-xl font-bold">
                    ${proEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo
                  </span>
                </div>
              </div>
            </div>

            <div className="text-center mt-10">
              <Button
                asChild
                size="lg"
                className="bg-white text-orange-500 hover:bg-orange-50 px-8 py-6 text-lg rounded-full font-semibold"
              >
                <a href={affiliateRegisterUrl} target="_blank" rel="noopener noreferrer">
                  Join Affiliate Program
                  <ExternalLink className="w-4 h-4 ml-2" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 text-center text-gray-500 text-sm">
        <p>© {new Date().getFullYear()} Pittch. All rights reserved.</p>
      </footer>
      </div>
    </>
  );
};

export default Affiliate;
