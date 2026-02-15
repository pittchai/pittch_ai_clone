import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";

const TermsOfService = () => {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Back to Home</span>
          </Link>
          <Logo />
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">Terms of Service</h1>
        <p className="text-gray-500 mb-8">Last updated: December 17, 2025</p>

        {/* Table of Contents */}
        <nav className="bg-gray-50 rounded-xl p-6 mb-12">
          <h2 className="font-semibold text-gray-900 mb-4">Table of Contents</h2>
          <ol className="list-decimal list-inside space-y-2 text-gray-600">
            <li><a href="#acceptance" className="hover:text-primary transition-colors">Acceptance of Terms</a></li>
            <li><a href="#description" className="hover:text-primary transition-colors">Description of Service</a></li>
            <li><a href="#registration" className="hover:text-primary transition-colors">Account Registration</a></li>
            <li><a href="#subscription" className="hover:text-primary transition-colors">Subscription Plans and Billing</a></li>
            <li><a href="#ai-credits" className="hover:text-primary transition-colors">AI Credits and Usage</a></li>
            <li><a href="#user-content" className="hover:text-primary transition-colors">User Content and Intellectual Property</a></li>
            <li><a href="#acceptable-use" className="hover:text-primary transition-colors">Acceptable Use Policy</a></li>
            <li><a href="#third-party" className="hover:text-primary transition-colors">Third-Party Services</a></li>
            <li><a href="#disclaimer" className="hover:text-primary transition-colors">Disclaimer of Warranties</a></li>
            <li><a href="#limitation" className="hover:text-primary transition-colors">Limitation of Liability</a></li>
            <li><a href="#indemnification" className="hover:text-primary transition-colors">Indemnification</a></li>
            <li><a href="#termination" className="hover:text-primary transition-colors">Termination</a></li>
            <li><a href="#governing-law" className="hover:text-primary transition-colors">Governing Law</a></li>
            <li><a href="#changes" className="hover:text-primary transition-colors">Changes to Terms</a></li>
            <li><a href="#contact" className="hover:text-primary transition-colors">Contact Information</a></li>
          </ol>
        </nav>

        {/* Terms Content */}
        <div className="prose prose-gray max-w-none">
          <p className="text-gray-600 mb-8">
            Welcome to Pittch. These Terms of Service ("Terms") govern your access to and use of the Pittch platform, including our website, applications, AI features, and related services (collectively, the "Service"). Please read these Terms carefully before using our Service.
          </p>

          <section id="acceptance" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Acceptance of Terms</h2>
            <p className="text-gray-600 mb-4">
              By creating an account or using the Service, you agree to be bound by these Terms and our Privacy Policy. If you are using the Service on behalf of an organization, you represent that you have the authority to bind that organization to these Terms.
            </p>
            <p className="text-gray-600 mb-4">
              If you do not agree to these Terms, you may not access or use the Service.
            </p>
          </section>

          <section id="description" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Description of Service</h2>
            <p className="text-gray-600 mb-4">
              Pittch is a platform designed to help UGC (User-Generated Content) creators manage and grow their business. Our Service includes:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li><strong>Millie AI Assistant:</strong> An AI-powered coaching tool that provides negotiation advice, contract analysis, rate calculations, content strategy, and personalized guidance</li>
              <li><strong>Lead Discovery:</strong> Tools to find and connect with brands looking for UGC creators</li>
              <li><strong>Pitch Generation:</strong> AI-powered creation of professional pitch documents</li>
              <li><strong>Email Campaigns:</strong> Automated outreach capabilities with scheduling and tracking</li>
              <li><strong>Deal Pipeline:</strong> Tools to track and manage brand partnerships</li>
              <li><strong>Invoice Management:</strong> Create, send, and track invoices for your creator work</li>
              <li><strong>Rate Calculator:</strong> AI-powered tool to determine fair pricing for deals</li>
              <li><strong>Contract Analyzer:</strong> AI review of brand contracts with risk assessment</li>
            </ul>
          </section>

          <section id="registration" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Account Registration</h2>
            <p className="text-gray-600 mb-4">
              To use certain features of the Service, you must create an account. When registering, you agree to:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Provide accurate, current, and complete information</li>
              <li>Maintain and update your information as needed</li>
              <li>Keep your password secure and confidential</li>
              <li>Be responsible for all activities under your account</li>
              <li>Notify us immediately of any unauthorized access</li>
            </ul>
            <p className="text-gray-600 mb-4">
              You must be at least 18 years old to create an account and use the Service. We reserve the right to suspend or terminate accounts that violate these Terms.
            </p>
          </section>

          <section id="subscription" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Subscription Plans and Billing</h2>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Available Plans</h3>
            <p className="text-gray-600 mb-4">We offer the following subscription tiers:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li><strong>Free Plan:</strong> Limited access with 10 monthly contacts and 10 monthly emails</li>
              <li><strong>Growth Plan ($39/month or $327.60/year):</strong> 500 monthly contacts, 500 monthly emails, 250 AI credits</li>
              <li><strong>Pro Plan ($99/month or $831.60/year):</strong> 2,000 monthly contacts, 2,000 monthly emails, 1,000 AI credits, multi-step email sequences</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Billing</h3>
            <p className="text-gray-600 mb-4">
              Subscription fees are billed in advance on a monthly or annual basis. All payments are processed securely through Stripe. By subscribing, you authorize us to charge your payment method for the subscription fees.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Cancellation and Refunds</h3>
            <p className="text-gray-600 mb-4">
              You may cancel your subscription at any time through your account settings or the Stripe customer portal. Upon cancellation:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>You will retain access until the end of your current billing period</li>
              <li>No refunds will be provided for partial billing periods</li>
              <li>Your account will revert to the Free plan after the subscription ends</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Price Changes</h3>
            <p className="text-gray-600 mb-4">
              We reserve the right to modify subscription prices. We will provide at least 30 days' notice before any price increase takes effect for existing subscribers.
            </p>
          </section>

          <section id="ai-credits" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">5. AI Credits and Usage</h2>
            <p className="text-gray-600 mb-4">
              Certain AI-powered features consume "AI credits." Each subscription plan includes a monthly allocation of credits:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Free Plan: 0 AI credits (no AI feature access)</li>
              <li>Growth Plan: 300 AI credits per month</li>
              <li>Pro Plan: 1,000 AI credits per month</li>
            </ul>
            <p className="text-gray-600 mb-4">
              AI credits are consumed when using features such as lead discovery, pitch generation, email template generation, contract analysis, and conversations with Millie. Credits reset at the beginning of each billing cycle and do not roll over.
            </p>
            <p className="text-gray-600 mb-4">
              Additional AI credit packs may be purchased:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>100 credits: $3</li>
              <li>200 credits: $5</li>
              <li>500 credits: $10</li>
            </ul>
            <p className="text-gray-600 mb-4">
              Purchased credit packs do not expire and are used after your monthly allocation is exhausted.
            </p>
          </section>

          <section id="user-content" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">6. User Content and Intellectual Property</h2>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Your Content</h3>
            <p className="text-gray-600 mb-4">
              You retain ownership of all content you upload or create through the Service ("User Content"), including:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Portfolio videos and photos</li>
              <li>Pitch documents</li>
              <li>Email templates</li>
              <li>Brand briefs and contracts you submit for analysis</li>
            </ul>
            <p className="text-gray-600 mb-4">
              By uploading User Content, you grant us a limited, non-exclusive license to use, store, and process your content solely for the purpose of providing the Service.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">AI-Generated Content</h3>
            <p className="text-gray-600 mb-4">
              Content generated by our AI features (pitch documents, email templates, negotiation scripts, etc.) is provided for your use. You are responsible for reviewing and customizing AI-generated content before use. We do not guarantee the accuracy, completeness, or suitability of AI-generated content.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Our Intellectual Property</h3>
            <p className="text-gray-600 mb-4">
              The Service, including its design, features, and functionality, is owned by Pittch and protected by intellectual property laws. You may not copy, modify, distribute, or create derivative works based on our Service without our express written permission.
            </p>
          </section>

          <section id="acceptable-use" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Acceptable Use Policy</h2>
            <p className="text-gray-600 mb-4">You agree not to use the Service to:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Violate any applicable laws or regulations</li>
              <li>Send spam, unsolicited messages, or misleading communications</li>
              <li>Impersonate any person or entity</li>
              <li>Upload malicious content or interfere with the Service's operation</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Use the Service for any fraudulent or deceptive purpose</li>
              <li>Scrape, harvest, or collect data from the Service without permission</li>
              <li>Circumvent any rate limits or usage restrictions</li>
              <li>Use automated means to access the Service except as explicitly permitted</li>
            </ul>
            <p className="text-gray-600 mb-4">
              When using our email features, you must comply with all applicable anti-spam laws including CAN-SPAM and GDPR. You are responsible for ensuring your outreach is compliant and professional.
            </p>
          </section>

          <section id="third-party" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Third-Party Services</h2>
            <p className="text-gray-600 mb-4">
              The Service integrates with third-party services including:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li><strong>Stripe:</strong> For payment processing</li>
              <li><strong>Google/Gmail:</strong> For email integration (optional)</li>
              <li><strong>AI Services:</strong> For powering Millie and other AI features</li>
            </ul>
            <p className="text-gray-600 mb-4">
              Your use of these third-party services is subject to their respective terms and privacy policies. We are not responsible for the availability, accuracy, or practices of third-party services.
            </p>
          </section>

          <section id="disclaimer" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Disclaimer of Warranties</h2>
            <p className="text-gray-600 mb-4">
              THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
            </p>
            <p className="text-gray-600 mb-4">
              We do not warrant that:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>The Service will be uninterrupted, secure, or error-free</li>
              <li>The results obtained from using the Service will be accurate or reliable</li>
              <li>AI-generated content will be free from errors or suitable for your specific needs</li>
              <li>Lead information will be accurate, current, or result in successful brand partnerships</li>
              <li>Contract analysis or negotiation advice constitutes legal advice</li>
            </ul>
            <p className="text-gray-600 mb-4">
              <strong>Important:</strong> Millie and our AI features provide general guidance and should not be considered legal, financial, or professional advice. Always consult qualified professionals for important business decisions.
            </p>
          </section>

          <section id="limitation" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Limitation of Liability</h2>
            <p className="text-gray-600 mb-4">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, PITTCH SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, USE, OR GOODWILL, ARISING OUT OF OR RELATED TO YOUR USE OF THE SERVICE.
            </p>
            <p className="text-gray-600 mb-4">
              OUR TOTAL LIABILITY FOR ANY CLAIMS ARISING OUT OF OR RELATED TO THESE TERMS OR THE SERVICE SHALL NOT EXCEED THE AMOUNT YOU PAID TO US IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
            </p>
          </section>

          <section id="indemnification" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">11. Indemnification</h2>
            <p className="text-gray-600 mb-4">
              You agree to indemnify, defend, and hold harmless Pittch and its officers, directors, employees, and agents from any claims, damages, losses, liabilities, and expenses (including reasonable attorneys' fees) arising out of or related to:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Your use of the Service</li>
              <li>Your User Content</li>
              <li>Your violation of these Terms</li>
              <li>Your violation of any rights of another party</li>
              <li>Your email campaigns or communications sent through the Service</li>
            </ul>
          </section>

          <section id="termination" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">12. Termination</h2>
            <p className="text-gray-600 mb-4">
              We may suspend or terminate your access to the Service at any time, with or without cause or notice, including if we believe you have violated these Terms. Upon termination:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Your right to use the Service will immediately cease</li>
              <li>You may request a copy of your data within 30 days</li>
              <li>We may delete your account and data after the 30-day period</li>
              <li>Provisions that by their nature should survive will remain in effect</li>
            </ul>
            <p className="text-gray-600 mb-4">
              You may terminate your account at any time by deleting your account through your settings.
            </p>
          </section>

          <section id="governing-law" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">13. Governing Law</h2>
            <p className="text-gray-600 mb-4">
              These Terms shall be governed by and construed in accordance with the laws of the State of Delaware, United States, without regard to its conflict of law provisions.
            </p>
            <p className="text-gray-600 mb-4">
              Any disputes arising from these Terms or the Service shall be resolved through binding arbitration in accordance with the rules of the American Arbitration Association, except that either party may seek injunctive relief in any court of competent jurisdiction.
            </p>
          </section>

          <section id="changes" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">14. Changes to Terms</h2>
            <p className="text-gray-600 mb-4">
              We reserve the right to modify these Terms at any time. We will notify you of material changes by posting the updated Terms on our website and updating the "Last updated" date. Your continued use of the Service after such changes constitutes acceptance of the modified Terms.
            </p>
          </section>

          <section id="contact" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">15. Contact Information</h2>
            <p className="text-gray-600 mb-4">
              If you have any questions about these Terms, please contact us at:
            </p>
            <div className="bg-gray-50 rounded-xl p-6">
              <p className="text-gray-900 font-semibold">Pittch</p>
              <p className="text-gray-600">Email: legal@pittch.ai</p>
              <p className="text-gray-600">For general inquiries: <Link to="/contact" className="text-primary hover:underline">Contact Us</Link></p>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-gray-400 text-sm">© 2025 Pittch. All rights reserved.</p>
          <div className="flex gap-6">
            <Link to="/privacy" className="text-gray-500 hover:text-gray-900 transition-colors text-sm">Privacy Policy</Link>
            <Link to="/contact" className="text-gray-500 hover:text-gray-900 transition-colors text-sm">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default TermsOfService;
