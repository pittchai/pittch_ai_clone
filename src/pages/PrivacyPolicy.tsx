import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";

const PrivacyPolicy = () => {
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
        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">Privacy Policy</h1>
        <p className="text-gray-500 mb-8">Last updated: December 17, 2025</p>

        {/* Table of Contents */}
        <nav className="bg-gray-50 rounded-xl p-6 mb-12">
          <h2 className="font-semibold text-gray-900 mb-4">Table of Contents</h2>
          <ol className="list-decimal list-inside space-y-2 text-gray-600">
            <li><a href="#information-we-collect" className="hover:text-primary transition-colors">Information We Collect</a></li>
            <li><a href="#how-we-use" className="hover:text-primary transition-colors">How We Use Your Information</a></li>
            <li><a href="#data-storage" className="hover:text-primary transition-colors">Data Storage and Security</a></li>
            <li><a href="#third-party" className="hover:text-primary transition-colors">Third-Party Services</a></li>
            <li><a href="#your-rights" className="hover:text-primary transition-colors">Your Rights and Choices</a></li>
            <li><a href="#data-retention" className="hover:text-primary transition-colors">Data Retention</a></li>
            <li><a href="#cookies" className="hover:text-primary transition-colors">Cookies and Tracking</a></li>
            <li><a href="#children" className="hover:text-primary transition-colors">Children's Privacy</a></li>
            <li><a href="#changes" className="hover:text-primary transition-colors">Changes to This Policy</a></li>
            <li><a href="#contact" className="hover:text-primary transition-colors">Contact Information</a></li>
          </ol>
        </nav>

        {/* Privacy Policy Content */}
        <div className="prose prose-gray max-w-none">
          <p className="text-gray-600 mb-8">
            Pittch ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform designed to help UGC (User-Generated Content) creators manage their business, including our AI assistant Millie, lead discovery tools, pitch generation features, and invoicing capabilities.
          </p>

          <section id="information-we-collect" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Information We Collect</h2>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Personal Information</h3>
            <p className="text-gray-600 mb-4">When you create an account or use our services, we may collect:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Name, email address, and phone number</li>
              <li>Profile information including bio, social media handles (Instagram, TikTok, YouTube)</li>
              <li>Payment information processed securely through Stripe</li>
              <li>Business information such as your creator categories, rates, and portfolio content</li>
              <li>Content you upload including videos, photos, and pitch documents</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Usage Data</h3>
            <p className="text-gray-600 mb-4">We automatically collect information about how you interact with our platform:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Device information (browser type, operating system, device identifiers)</li>
              <li>Log data (IP address, access times, pages viewed)</li>
              <li>Feature usage patterns and preferences</li>
              <li>Campaign performance metrics (email opens, clicks, responses)</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">AI Interaction Data</h3>
            <p className="text-gray-600 mb-4">When you use our AI features including Millie (our AI assistant), we collect:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Conversations with Millie for providing personalized coaching</li>
              <li>Contract text submitted for analysis</li>
              <li>Brand briefs and content descriptions for strategy generation</li>
              <li>Rate calculation inputs and negotiation context</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Gmail Integration Data</h3>
            <p className="text-gray-600 mb-4">If you choose to connect your Gmail account, we access the following through Google's OAuth 2.0:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li><strong>gmail.send scope:</strong> This permission allows Pittch to send emails on your behalf through your connected Gmail account. We use this solely to send outreach emails to brands and invoice emails to your clients.</li>
              <li>OAuth access and refresh tokens to maintain your Gmail connection</li>
              <li>Your Gmail email address for identification and as the "From" address when sending emails</li>
            </ul>
            <p className="text-gray-600 mb-4"><strong>What we do NOT access:</strong></p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>We cannot read, view, or access any emails in your inbox</li>
              <li>We cannot access your Gmail contacts or address book</li>
              <li>We cannot modify, delete, or organize your emails</li>
              <li>We cannot access any email content beyond what you compose within Pittch</li>
            </ul>
          </section>

          <section id="how-we-use" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">2. How We Use Your Information</h2>
            <p className="text-gray-600 mb-4">We use the information we collect to:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Provide, maintain, and improve our services</li>
              <li>Process your subscription payments and manage your account</li>
              <li>Generate AI-powered pitch documents and email templates</li>
              <li>Discover and provide brand leads matching your creator profile</li>
              <li>Send outreach emails to brands on your behalf</li>
              <li>Provide personalized coaching through Millie based on your conversation history</li>
              <li>Analyze contracts and provide negotiation recommendations</li>
              <li>Generate and send invoices to your brand clients</li>
              <li>Track campaign performance and deal pipeline</li>
              <li>Send you important updates about our service</li>
              <li>Respond to your requests and support inquiries</li>
            </ul>
          </section>

          <section id="data-storage" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Data Storage and Security</h2>
            <p className="text-gray-600 mb-4">
              We implement industry-standard security measures to protect your personal information:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>All data is encrypted in transit using TLS/SSL</li>
              <li>Sensitive data is encrypted at rest</li>
              <li>OAuth tokens for Gmail integration are stored securely with automatic refresh handling</li>
              <li>Payment information is processed by Stripe and never stored on our servers</li>
              <li>We use Row-Level Security (RLS) policies to ensure users can only access their own data</li>
              <li>Regular security audits and monitoring</li>
            </ul>
            <p className="text-gray-600 mb-4">
              Your data is hosted on secure cloud infrastructure. While we implement robust security measures, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section id="third-party" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Third-Party Services</h2>
            <p className="text-gray-600 mb-4">We integrate with the following third-party services:</p>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Stripe</h3>
            <p className="text-gray-600 mb-4">
              We use Stripe for payment processing. Your payment information is sent directly to Stripe and is subject to their <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Privacy Policy</a>.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Google (Gmail API)</h3>
            <p className="text-gray-600 mb-4">
              If you connect your Gmail account, we use Google's OAuth 2.0 for authentication and the Gmail API to send emails. We request only the <code className="bg-gray-100 px-1 rounded">gmail.send</code> scope, which is the minimum permission necessary to send emails on your behalf. See Google's <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Privacy Policy</a>.
            </p>
            
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-4">
              <h4 className="font-semibold text-blue-900 mb-2">Google API Services User Data Policy Compliance</h4>
              <p className="text-blue-800 text-sm mb-3">
                Pittch's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-medium">Google API Services User Data Policy</a>, including the Limited Use requirements.
              </p>
              <p className="text-blue-800 text-sm mb-2"><strong>Limited Use Disclosure:</strong></p>
              <ul className="list-disc list-inside text-blue-800 text-sm space-y-1">
                <li>We only use Gmail data to send emails that you explicitly compose and initiate within Pittch</li>
                <li>We do not use Gmail data to serve advertisements</li>
                <li>We do not transfer Gmail data to third parties unless necessary to provide our email sending service, comply with applicable laws, or as part of a merger or acquisition</li>
                <li>We do not use Gmail data for any purpose other than providing the email sending functionality you requested</li>
                <li>Humans do not read your Gmail data unless you give us affirmative consent, it's necessary for security purposes, to comply with law, or for internal operations</li>
              </ul>
            </div>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">AI Services</h3>
            <p className="text-gray-600 mb-4">
              We use AI models to power features like Millie, pitch generation, contract analysis, and rate calculation. Your inputs are processed to generate outputs but are not used to train third-party AI models.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Resend</h3>
            <p className="text-gray-600 mb-4">
              For users who haven't connected Gmail, we use Resend to send emails on your behalf. Emails are sent from hello@pittch.ai with your email as the reply-to address.
            </p>
          </section>

          <section id="your-rights" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Your Rights and Choices</h2>
            <p className="text-gray-600 mb-4">Depending on your location, you may have the following rights:</p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li><strong>Access:</strong> Request a copy of the personal data we hold about you</li>
              <li><strong>Correction:</strong> Request that we correct inaccurate or incomplete data</li>
              <li><strong>Deletion:</strong> Request that we delete your personal data</li>
              <li><strong>Portability:</strong> Request your data in a portable format</li>
              <li><strong>Objection:</strong> Object to certain processing of your data</li>
              <li><strong>Withdrawal:</strong> Withdraw consent where processing is based on consent</li>
            </ul>
            <p className="text-gray-600 mb-4">
              To exercise any of these rights, please contact us at privacy@pittch.ai. We will respond to your request within 30 days.
            </p>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Revoking Gmail Access</h3>
            <p className="text-gray-600 mb-4">
              You can disconnect your Gmail account from Pittch at any time through the Settings page in your dashboard. When you disconnect:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>We immediately delete your Gmail OAuth tokens from our database</li>
              <li>We can no longer send emails on your behalf</li>
              <li>Your previously sent campaign emails and their analytics remain in your account</li>
            </ul>
            <p className="text-gray-600 mb-4">
              You can also revoke Pittch's access directly through your Google Account at any time by visiting <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">https://myaccount.google.com/permissions</a> and removing Pittch from the list of connected apps.
            </p>

            <p className="text-gray-600 mb-4">
              <strong>California Residents:</strong> Under the CCPA, you have additional rights including the right to know what personal information we collect and how it's used, and the right to opt-out of the sale of personal information. We do not sell your personal information.
            </p>
            <p className="text-gray-600 mb-4">
              <strong>EU/EEA Residents:</strong> Under GDPR, you have the rights listed above. Our legal basis for processing is typically contractual necessity (to provide our services) or legitimate interests (to improve our platform).
            </p>
          </section>

          <section id="data-retention" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Data Retention</h2>
            <p className="text-gray-600 mb-4">
              We retain your personal information for as long as your account is active or as needed to provide you services. We may also retain certain information as required by law or for legitimate business purposes such as:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Maintaining records of transactions for tax and accounting purposes</li>
              <li>Preserving evidence for legal claims or disputes</li>
              <li>Complying with regulatory requirements</li>
            </ul>

            <h3 className="text-lg font-semibold text-gray-900 mb-3">Gmail Token Retention</h3>
            <p className="text-gray-600 mb-4">
              Gmail OAuth tokens are retained only while your Gmail account is connected. Tokens are permanently deleted when:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>You disconnect your Gmail account through Pittch Settings</li>
              <li>You revoke access through Google Account permissions</li>
              <li>You delete your Pittch account</li>
              <li>Google invalidates the tokens (e.g., password change, security event)</li>
            </ul>

            <p className="text-gray-600 mb-4">
              When you delete your account, we will delete or anonymize your personal data within 30 days, except where retention is required by law.
            </p>
          </section>

          <section id="cookies" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Cookies and Tracking</h2>
            <p className="text-gray-600 mb-4">
              We use cookies and similar technologies to:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-4 space-y-2">
              <li>Keep you signed in to your account</li>
              <li>Remember your preferences</li>
              <li>Understand how you use our platform</li>
              <li>Track email opens and clicks for campaign analytics</li>
            </ul>
            <p className="text-gray-600 mb-4">
              You can control cookies through your browser settings. Note that disabling cookies may affect the functionality of our platform.
            </p>
          </section>

          <section id="children" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Children's Privacy</h2>
            <p className="text-gray-600 mb-4">
              Our services are not intended for individuals under the age of 18. We do not knowingly collect personal information from children. If we learn that we have collected personal information from a child under 18, we will take steps to delete that information as quickly as possible.
            </p>
          </section>

          <section id="changes" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Changes to This Policy</h2>
            <p className="text-gray-600 mb-4">
              We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new Privacy Policy on this page and updating the "Last updated" date. We encourage you to review this Privacy Policy periodically.
            </p>
          </section>

          <section id="contact" className="mb-10">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Contact Information</h2>
            <p className="text-gray-600 mb-4">
              If you have any questions about this Privacy Policy or our data practices, please contact us at:
            </p>
            <div className="bg-gray-50 rounded-xl p-6">
              <p className="text-gray-900 font-semibold">Pittch</p>
              <p className="text-gray-600">Email: privacy@pittch.ai</p>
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
            <Link to="/terms" className="text-gray-500 hover:text-gray-900 transition-colors text-sm">Terms of Service</Link>
            <Link to="/contact" className="text-gray-500 hover:text-gray-900 transition-colors text-sm">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PrivacyPolicy;
