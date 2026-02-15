import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { User, DollarSign, CreditCard, Save, Crown, ChevronRight, ChevronDown, BarChart3, Mail, Loader2 } from "lucide-react";
import GmailConnection from "@/components/settings/GmailConnection";
import { useSubscription } from "@/hooks/useSubscription";
import UsageStats from "@/components/UsageStats";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { SignatureImageUpload } from "@/components/settings/SignatureImageUpload";
import { SignaturePreview, generateSignatureHtml } from "@/components/settings/SignaturePreview";

const CATEGORIES = [
  "Beauty & Cosmetics",
  "Fashion & Apparel", 
  "Food & Beverage",
  "Health & Wellness",
  "Home & Lifestyle",
  "Tech & Gaming",
  "Travel & Hospitality",
  "Finance & Business",
  "Entertainment",
  "Education",
];

interface CollapsibleSectionProps {
  title: string;
  icon: React.ElementType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  onSave?: () => void;
  isSaving?: boolean;
}

const CollapsibleSection = ({ 
  title, 
  icon: Icon, 
  open, 
  onOpenChange, 
  children,
  onSave,
  isSaving
}: CollapsibleSectionProps) => {
  const SaveButton = () => onSave ? (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <Button
        size="sm"
        onClick={onSave}
        disabled={isSaving}
        className="gap-2 rounded-full bg-gray-900 hover:bg-gray-800 text-white"
      >
        {isSaving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {isSaving ? "Saving..." : `Save ${title}`}
      </Button>
    </div>
  ) : null;

  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <Card className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <CollapsibleTrigger className="w-full p-4 sm:p-6 flex items-center justify-between sm:cursor-default">
          <div className="flex items-center gap-3">
            <Icon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900">{title}</h2>
          </div>
          <ChevronDown className={cn(
            "h-5 w-5 text-gray-400 sm:hidden transition-transform",
            open && "rotate-180"
          )} />
        </CollapsibleTrigger>
        
        {/* Mobile: Use CollapsibleContent for collapse behavior */}
        <CollapsibleContent className="sm:hidden">
          <div className="px-4 pb-4">
            {children}
            <SaveButton />
          </div>
        </CollapsibleContent>
        
        {/* Desktop: Always visible, no collapse behavior */}
        <div className="hidden sm:block px-6 pb-6">
          {children}
          <SaveButton />
        </div>
      </Card>
    </Collapsible>
  );
};

const Settings = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const gmailSectionRef = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<any>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const { plan, isPaid, limits, usage } = useSubscription();
  
  // Section collapse states for mobile
  const [profileOpen, setProfileOpen] = useState(true);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [signatureOpen, setSignatureOpen] = useState(false);

  // Auto-scroll to Gmail section when hash is #gmail
  useEffect(() => {
    if (location.hash === '#gmail' && gmailSectionRef.current) {
      setTimeout(() => {
        gmailSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // Clear the hash after scrolling
        window.history.replaceState(null, '', location.pathname);
      }, 100);
    }
  }, [location.hash, location.pathname]);

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Get email from auth user (works for both email/password and Google OAuth)
        setUserEmail(user.email || "");
        
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        setProfile(data || {});
      }
    };
    fetchProfile();
  }, []);

  const handleSaveSection = async (fields: string[], sectionName: string) => {
    setSavingSection(sectionName);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Build update object with only the specified fields
      const updateData: Record<string, any> = { 
        id: user.id,
        updated_at: new Date().toISOString()
      };
      fields.forEach(field => {
        updateData[field] = profile[field];
      });

      const { error } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', user.id);

      if (error) throw error;
      toast.success(`${sectionName} saved!`);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSavingSection(null);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          ...profile,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;
      toast.success("Profile updated successfully!");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (category: string) => {
    const current = profile?.categories || [];
    const updated = current.includes(category)
      ? current.filter((c: string) => c !== category)
      : [...current, category];
    setProfile({ ...profile, categories: updated });
  };

  if (!profile) return <DashboardLayout><div>Loading...</div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1 sm:mb-2">Settings</h1>
          <p className="text-sm sm:text-base text-gray-600">Manage your profile and preferences</p>
        </div>

        {/* Profile Section */}
        <CollapsibleSection 
          title="Creator Profile" 
          icon={User} 
          open={profileOpen} 
          onOpenChange={setProfileOpen}
          onSave={() => handleSaveSection(
            ['full_name', 'bio', 'social_instagram', 'social_tiktok', 'social_youtube'],
            'Profile'
          )}
          isSaving={savingSection === 'Profile'}
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-700 text-sm">Email</Label>
              <Input
                id="email"
                value={userEmail}
                disabled
                className="bg-gray-100 border-gray-200 min-h-[44px] text-gray-500 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500">Email cannot be changed</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fullName" className="text-gray-700 text-sm">Full Name</Label>
              <Input
                id="fullName"
                value={profile.full_name || ''}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                placeholder="Your name"
                className="bg-gray-50 border-gray-200 min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio" className="text-gray-700 text-sm">Bio</Label>
              <Textarea
                id="bio"
                value={profile.bio || ''}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Tell brands about yourself..."
                rows={4}
                className="bg-gray-50 border-gray-200 min-h-[100px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="instagram" className="text-gray-700 text-sm">Instagram</Label>
                <Input
                  id="instagram"
                  value={profile.social_instagram || ''}
                  onChange={(e) => setProfile({ ...profile, social_instagram: e.target.value })}
                  placeholder="@username"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tiktok" className="text-gray-700 text-sm">TikTok</Label>
                <Input
                  id="tiktok"
                  value={profile.social_tiktok || ''}
                  onChange={(e) => setProfile({ ...profile, social_tiktok: e.target.value })}
                  placeholder="@username"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="youtube" className="text-gray-700 text-sm">YouTube</Label>
                <Input
                  id="youtube"
                  value={profile.social_youtube || ''}
                  onChange={(e) => setProfile({ ...profile, social_youtube: e.target.value })}
                  placeholder="Channel name"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* Engagement Metrics */}
        <CollapsibleSection 
          title="Engagement Metrics" 
          icon={BarChart3} 
          open={metricsOpen} 
          onOpenChange={setMetricsOpen}
          onSave={() => handleSaveSection(
            ['total_views', 'avg_engagement_rate', 'brands_worked_with', 'content_pieces'],
            'Metrics'
          )}
          isSaving={savingSection === 'Metrics'}
        >
          <div>
            <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">
              These metrics will be available as merge tags in your pitch emails and can be included automatically by AI.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="totalViews" className="text-gray-700 text-sm">Total Views</Label>
                <Input
                  id="totalViews"
                  type="number"
                  inputMode="numeric"
                  value={profile.total_views || ''}
                  onChange={(e) => setProfile({ ...profile, total_views: parseInt(e.target.value) || 0 })}
                  placeholder="250000"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="avgEngagement" className="text-gray-700 text-sm">Avg Engagement Rate (%)</Label>
                <Input
                  id="avgEngagement"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={profile.avg_engagement_rate || ''}
                  onChange={(e) => setProfile({ ...profile, avg_engagement_rate: parseFloat(e.target.value) || 0 })}
                  placeholder="4.5"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="brandsWorkedWith" className="text-gray-700 text-sm">Brands Worked With</Label>
                <Input
                  id="brandsWorkedWith"
                  type="number"
                  inputMode="numeric"
                  value={profile.brands_worked_with || ''}
                  onChange={(e) => setProfile({ ...profile, brands_worked_with: parseInt(e.target.value) || 0 })}
                  placeholder="12"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contentPieces" className="text-gray-700 text-sm">Content Pieces Created</Label>
                <Input
                  id="contentPieces"
                  type="number"
                  inputMode="numeric"
                  value={profile.content_pieces || ''}
                  onChange={(e) => setProfile({ ...profile, content_pieces: parseInt(e.target.value) || 0 })}
                  placeholder="85"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
            </div>
          </div>
        </CollapsibleSection>

        {/* Email Signature */}
        <CollapsibleSection 
          title="Email Signature" 
          icon={Mail} 
          open={signatureOpen} 
          onOpenChange={setSignatureOpen}
          onSave={() => {
            // Generate HTML signature before saving
            const htmlSignature = generateSignatureHtml({
              imageUrl: profile.signature_image_url,
              fullName: profile.full_name,
              jobTitle: profile.job_title,
              company: profile.company,
              phone: profile.phone,
              email: profile.signature_email || userEmail,
              website: profile.website,
              instagram: profile.social_instagram,
              tiktok: profile.social_tiktok,
              youtube: profile.social_youtube,
              facebook: profile.social_facebook,
              linkedin: profile.social_linkedin,
              twitter: profile.social_twitter,
            });
            const updatedProfile = { ...profile, email_signature: htmlSignature };
            setProfile(updatedProfile);
            // Save using updatedProfile directly to avoid stale state
            const saveSignature = async () => {
              setSavingSection('Signature');
              try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;
                const fields = ['use_custom_signature', 'email_signature', 'signature_image_url', 'job_title', 'company', 'phone', 'website', 'signature_email', 'social_instagram', 'social_tiktok', 'social_youtube', 'social_facebook', 'social_linkedin', 'social_twitter'];
                const updateData: Record<string, any> = { id: user.id, updated_at: new Date().toISOString() };
                fields.forEach(field => { updateData[field] = updatedProfile[field]; });
                const { error } = await supabase.from('profiles').update(updateData).eq('id', user.id);
                if (error) throw error;
                toast.success('Signature saved!');
              } catch (error: any) {
                toast.error(error.message);
              } finally {
                setSavingSection(null);
              }
            };
            saveSignature();
          }}
          isSaving={savingSection === 'Signature'}
        >
          <div className="space-y-6">
            <p className="text-xs sm:text-sm text-gray-600">
              Create a professional email signature that's automatically added to all your pitch emails.
            </p>

            {/* Image Upload */}
            <div className="flex justify-center">
              <SignatureImageUpload
                imageUrl={profile.signature_image_url}
                onImageChange={(url) => setProfile({ ...profile, signature_image_url: url })}
              />
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sigFullName" className="text-gray-700 text-sm">Full Name</Label>
                <Input
                  id="sigFullName"
                  value={profile.full_name || ''}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  placeholder="Your name"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jobTitle" className="text-gray-700 text-sm">Job Title</Label>
                <Input
                  id="jobTitle"
                  value={profile.job_title || ''}
                  onChange={(e) => setProfile({ ...profile, job_title: e.target.value })}
                  placeholder="Content Creator"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company" className="text-gray-700 text-sm">Company / Brand</Label>
                <Input
                  id="company"
                  value={profile.company || ''}
                  onChange={(e) => setProfile({ ...profile, company: e.target.value })}
                  placeholder="Your brand or company"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sigPhone" className="text-gray-700 text-sm">Phone Number</Label>
                <Input
                  id="sigPhone"
                  value={profile.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+1 (555) 123-4567"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sigEmail" className="text-gray-700 text-sm">Email</Label>
                <Input
                  id="sigEmail"
                  value={profile.signature_email ?? ''}
                  onChange={(e) => setProfile({ ...profile, signature_email: e.target.value })}
                  placeholder={userEmail || "your@email.com"}
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
                <p className="text-xs text-gray-500">Leave blank to use your account email</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sigWebsite" className="text-gray-700 text-sm">Website</Label>
                <Input
                  id="sigWebsite"
                  value={profile.website || ''}
                  onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                  placeholder="yourwebsite.com"
                  className="bg-gray-50 border-gray-200 min-h-[44px]"
                />
              </div>
            </div>

            {/* Social Media Links */}
            <div>
              <Label className="text-gray-700 text-sm font-medium mb-3 block">Social Media Links</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sigInstagram" className="text-gray-500 text-xs">Instagram</Label>
                  <Input
                    id="sigInstagram"
                    value={profile.social_instagram || ''}
                    onChange={(e) => setProfile({ ...profile, social_instagram: e.target.value })}
                    placeholder="@username or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sigTiktok" className="text-gray-500 text-xs">TikTok</Label>
                  <Input
                    id="sigTiktok"
                    value={profile.social_tiktok || ''}
                    onChange={(e) => setProfile({ ...profile, social_tiktok: e.target.value })}
                    placeholder="@username or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sigYoutube" className="text-gray-500 text-xs">YouTube</Label>
                  <Input
                    id="sigYoutube"
                    value={profile.social_youtube || ''}
                    onChange={(e) => setProfile({ ...profile, social_youtube: e.target.value })}
                    placeholder="Channel name or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sigFacebook" className="text-gray-500 text-xs">Facebook</Label>
                  <Input
                    id="sigFacebook"
                    value={profile.social_facebook || ''}
                    onChange={(e) => setProfile({ ...profile, social_facebook: e.target.value })}
                    placeholder="Username or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sigLinkedin" className="text-gray-500 text-xs">LinkedIn</Label>
                  <Input
                    id="sigLinkedin"
                    value={profile.social_linkedin || ''}
                    onChange={(e) => setProfile({ ...profile, social_linkedin: e.target.value })}
                    placeholder="Username or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sigTwitter" className="text-gray-500 text-xs">X (Twitter)</Label>
                  <Input
                    id="sigTwitter"
                    value={profile.social_twitter || ''}
                    onChange={(e) => setProfile({ ...profile, social_twitter: e.target.value })}
                    placeholder="Username or URL"
                    className="bg-gray-50 border-gray-200 min-h-[44px]"
                  />
                </div>
              </div>
            </div>

            {/* Live Preview */}
            <SignaturePreview
              imageUrl={profile.signature_image_url}
              fullName={profile.full_name}
              jobTitle={profile.job_title}
              company={profile.company}
              phone={profile.phone}
              email={profile.signature_email || userEmail}
              website={profile.website}
              instagram={profile.social_instagram}
              tiktok={profile.social_tiktok}
              youtube={profile.social_youtube}
              facebook={profile.social_facebook}
              linkedin={profile.social_linkedin}
              twitter={profile.social_twitter}
            />

            {/* Custom Signature Toggle */}
            <div className="pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="customSignature" className="text-gray-700 text-sm">Use custom HTML signature</Label>
                  <p className="text-xs text-gray-500">Override the visual builder with your own HTML</p>
                </div>
                <Switch
                  id="customSignature"
                  checked={profile.use_custom_signature || false}
                  onCheckedChange={(checked) => setProfile({ ...profile, use_custom_signature: checked })}
                />
              </div>

              {profile.use_custom_signature && (
                <div className="mt-4 space-y-2">
                  <Label htmlFor="signatureText" className="text-gray-700 text-sm">Custom HTML Signature</Label>
                  <Textarea
                    id="signatureText"
                    value={profile.email_signature || ''}
                    onChange={(e) => setProfile({ ...profile, email_signature: e.target.value })}
                    placeholder="<div>Your custom HTML signature...</div>"
                    rows={6}
                    className="bg-gray-50 border-gray-200 min-h-[120px] font-mono text-sm"
                  />
                </div>
              )}
            </div>
          </div>
        </CollapsibleSection>

        {/* Gmail Connection */}
        <div ref={gmailSectionRef}>
          <GmailConnection />
        </div>

        {/* Categories */}
        <CollapsibleSection 
          title="Content Categories" 
          icon={User} 
          open={categoriesOpen} 
          onOpenChange={setCategoriesOpen}
          onSave={() => handleSaveSection(['categories'], 'Categories')}
          isSaving={savingSection === 'Categories'}
        >
          <div>
            <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">
              Select the niches you create content in
            </p>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((category) => (
                <Badge
                  key={category}
                  className={cn(
                    "cursor-pointer transition-all px-3 py-2 text-xs sm:text-sm min-h-[36px] sm:min-h-[32px]",
                    "active:scale-95 sm:hover:scale-105",
                    profile?.categories?.includes(category)
                      ? 'bg-primary text-primary-foreground border-0'
                      : 'bg-gray-100 text-gray-600 border-0 hover:bg-gray-200'
                  )}
                  onClick={() => toggleCategory(category)}
                >
                  {category}
                </Badge>
              ))}
            </div>
          </div>
        </CollapsibleSection>

        {/* Pricing */}
        <CollapsibleSection 
          title="Pricing" 
          icon={DollarSign} 
          open={pricingOpen} 
          onOpenChange={setPricingOpen}
          onSave={() => handleSaveSection(['hourly_rate', 'project_rate'], 'Pricing')}
          isSaving={savingSection === 'Pricing'}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="hourlyRate" className="text-gray-700 text-sm">Hourly Rate</Label>
              <Input
                id="hourlyRate"
                type="number"
                inputMode="numeric"
                value={profile.hourly_rate || ''}
                onChange={(e) => setProfile({ ...profile, hourly_rate: e.target.value })}
                placeholder="150"
                className="bg-gray-50 border-gray-200 min-h-[44px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="projectRate" className="text-gray-700 text-sm">Project Rate</Label>
              <Input
                id="projectRate"
                type="number"
                inputMode="numeric"
                value={profile.project_rate || ''}
                onChange={(e) => setProfile({ ...profile, project_rate: e.target.value })}
                placeholder="1000"
                className="bg-gray-50 border-gray-200 min-h-[44px]"
              />
            </div>
          </div>
        </CollapsibleSection>

        {/* Payment */}
        <CollapsibleSection 
          title="Payment Method" 
          icon={CreditCard} 
          open={paymentOpen} 
          onOpenChange={setPaymentOpen}
          onSave={() => handleSaveSection(['payment_method'], 'Payment')}
          isSaving={savingSection === 'Payment'}
        >
          <div className="space-y-2">
            <Label htmlFor="paymentMethod" className="text-gray-700 text-sm">Preferred Payment Method</Label>
            <Input
              id="paymentMethod"
              value={profile.payment_method || ''}
              onChange={(e) => setProfile({ ...profile, payment_method: e.target.value })}
              placeholder="PayPal, Venmo, Bank Transfer, etc."
              className="bg-gray-50 border-gray-200 min-h-[44px]"
            />
          </div>
        </CollapsibleSection>

        {/* Subscription Section - Always visible */}
        <Card className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <Crown className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            <h2 className="text-lg sm:text-xl font-semibold text-gray-900">Subscription</h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className={`capitalize ${isPaid ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-600'} border-0`}>
                  {plan} Plan
                </Badge>
              </div>
              <p className="text-sm text-gray-500">
                {isPaid ? 'Your subscription renews monthly' : 'Upgrade to unlock more features'}
              </p>
            </div>
            <Button 
              variant="outline"
              className="gap-2 rounded-full min-h-[44px] w-full sm:w-auto"
              onClick={() => navigate(isPaid ? '/manage-subscription' : '/subscription')}
            >
              {isPaid ? 'Manage Plan' : 'Upgrade'}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <UsageStats
            unlocksUsed={usage.unlocksUsed}
            unlocksLimit={limits.unlocks}
            aiCreditsUsed={usage.aiCreditsUsed}
            aiCreditsLimit={limits.aiCredits}
            compact
          />
        </Card>

        {/* Support Contact */}
        <Card className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-sm sm:text-base text-gray-600">
            Need help? Contact us at{" "}
            <a 
              href="mailto:support@pittch.ai" 
              className="text-primary hover:underline font-medium"
            >
              support@pittch.ai
            </a>
          </p>
        </Card>

        <div className="sticky bottom-20 md:bottom-0 left-0 right-0 -mx-4 px-4 pb-4 pt-2 bg-gradient-to-t from-background via-background to-transparent">
          <Button
            className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-full hover:scale-[1.02] transition-transform min-h-[48px]"
            onClick={handleSave}
            disabled={loading}
          >
            <Save className="mr-2 h-5 w-5" />
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
