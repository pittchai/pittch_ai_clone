import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { MapPin, Save, Plus, X, Loader2, Globe } from "lucide-react";
import { toast } from "sonner";
import type { PortfolioData, PortfolioBrand } from "@/pages/PortfolioEdit";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { SaveStatusIndicator } from "./SaveStatusIndicator";
import BrandLogo from "@/components/BrandLogo";

interface ProfileTabProps {
  portfolio: PortfolioData;
  onSave: (updates: Partial<PortfolioData>, options?: { quiet?: boolean }) => Promise<void>;
  saving: boolean;
  brands: PortfolioBrand[];
  setBrands: React.Dispatch<React.SetStateAction<PortfolioBrand[]>>;
}

const defaultBenefits = [
  "Relatable, conversion-focused content",
  "Fast turnaround times",
  "Clear communication",
  "Content optimized for ads and organic",
];

export const ProfileTab = ({ portfolio, onSave, saving, brands, setBrands }: ProfileTabProps) => {
  const [displayName, setDisplayName] = useState(portfolio.display_name || "");
  const [tagline, setTagline] = useState(portfolio.tagline || "Content Creator");
  const [headerBio, setHeaderBio] = useState(portfolio.header_bio || "");
  const [bio, setBio] = useState(portfolio.bio || "");
  const [location, setLocation] = useState(portfolio.location || "");
  const [email, setEmail] = useState(portfolio.email || "");
  const [contactButtonText, setContactButtonText] = useState(portfolio.contact_button_text || "Say Hi!");
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandUrl, setNewBrandUrl] = useState("");
  const [benefits, setBenefits] = useState<string[]>(
    portfolio.benefits && portfolio.benefits.length > 0 ? portfolio.benefits : defaultBenefits
  );
  const [newBenefit, setNewBenefit] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const isInitialMount = useRef(true);

  // Debounced values for auto-save
  const debouncedDisplayName = useDebouncedValue(displayName, 1500);
  const debouncedTagline = useDebouncedValue(tagline, 1500);
  const debouncedHeaderBio = useDebouncedValue(headerBio, 1500);
  const debouncedBio = useDebouncedValue(bio, 1500);
  const debouncedLocation = useDebouncedValue(location, 1500);
  const debouncedEmail = useDebouncedValue(email, 1500);
  const debouncedContactButtonText = useDebouncedValue(contactButtonText, 1500);
  const debouncedBenefits = useDebouncedValue(benefits, 1500);

  // Auto-save effect
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const hasChanges =
      debouncedDisplayName !== (portfolio.display_name || "") ||
      debouncedTagline !== (portfolio.tagline || "Content Creator") ||
      debouncedHeaderBio !== (portfolio.header_bio || "") ||
      debouncedBio !== (portfolio.bio || "") ||
      debouncedLocation !== (portfolio.location || "") ||
      debouncedEmail !== (portfolio.email || "") ||
      debouncedContactButtonText !== (portfolio.contact_button_text || "Say Hi!") ||
      JSON.stringify(debouncedBenefits) !== JSON.stringify(portfolio.benefits || defaultBenefits);

    if (hasChanges) {
      setSaveStatus("saving");
      onSave({
        display_name: debouncedDisplayName,
        tagline: debouncedTagline,
        header_bio: debouncedHeaderBio,
        bio: debouncedBio,
        location: debouncedLocation,
        email: debouncedEmail,
        contact_button_text: debouncedContactButtonText,
        benefits: debouncedBenefits,
      }, { quiet: true }).then(() => {
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 2000);
      });
    }
  }, [
    debouncedDisplayName,
    debouncedTagline,
    debouncedHeaderBio,
    debouncedBio,
    debouncedLocation,
    debouncedEmail,
    debouncedContactButtonText,
    debouncedBenefits,
  ]);

  const handleSave = async () => {
    await onSave({
      display_name: displayName,
      tagline,
      header_bio: headerBio,
      bio,
      location,
      email,
      contact_button_text: contactButtonText,
      benefits,
    });
  };

  const addBenefit = () => {
    if (!newBenefit.trim()) return;
    setBenefits([...benefits, newBenefit.trim()]);
    setNewBenefit("");
  };

  const removeBenefit = (index: number) => {
    setBenefits(benefits.filter((_, i) => i !== index));
  };

  const updateBenefit = (index: number, value: string) => {
    const updated = [...benefits];
    updated[index] = value;
    setBenefits(updated);
  };

  const addBrand = async () => {
    if (!newBrandName.trim()) return;

    try {
      const { data, error } = await supabase
        .from("portfolio_brands")
        .insert({
          portfolio_id: portfolio.id,
          brand_name: newBrandName.trim(),
          website: newBrandUrl.trim() || null,
          sort_order: brands.length,
        })
        .select()
        .single();

      if (error) throw error;
      
      setBrands([...brands, data as PortfolioBrand]);
      setNewBrandName("");
      setNewBrandUrl("");
      toast.success("Brand added!");
    } catch (error: any) {
      toast.error("Failed to add brand");
    }
  };

  const removeBrand = async (brandId: string) => {
    try {
      const { error } = await supabase
        .from("portfolio_brands")
        .delete()
        .eq("id", brandId);

      if (error) throw error;
      
      setBrands(brands.filter(b => b.id !== brandId));
      toast.success("Brand removed");
    } catch (error: any) {
      toast.error("Failed to remove brand");
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-lg">Your Profile</h3>
          <SaveStatusIndicator status={saveStatus} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="displayName">Display Name</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tagline">Tagline</Label>
            <Input
              id="tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Content Creator"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="headerBio">Short Intro</Label>
            <div className="relative">
              <Textarea
                id="headerBio"
                value={headerBio}
                onChange={(e) => setHeaderBio(e.target.value.slice(0, 160))}
                placeholder="A brief 1-2 sentence intro that appears in your hero section..."
                rows={2}
                className="resize-none"
              />
              <span className="absolute bottom-2 right-2 text-xs text-muted-foreground">
                {headerBio.length}/160
              </span>
            </div>
            <p className="text-xs text-muted-foreground">This appears in your hero section</p>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="bio">About Me</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Your full bio for the About Me section..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground">This appears in your About Me section</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Los Angeles, CA"
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Contact Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contactButton">Contact Button Text</Label>
            <Input
              id="contactButton"
              value={contactButtonText}
              onChange={(e) => setContactButtonText(e.target.value)}
              placeholder="Say Hi!"
            />
          </div>
        </div>

        <Button onClick={handleSave} disabled={saving} className="mt-6">
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Save Changes
        </Button>
      </Card>

      {/* Why Brands Work With Me */}
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-4">Why Brands Work With Me</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Highlight your key strengths to attract brands.
        </p>

        <div className="space-y-2 mb-4">
          {benefits.map((benefit, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                value={benefit}
                onChange={(e) => updateBenefit(index, e.target.value)}
                className="flex-1"
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeBenefit(index)}
                className="text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Input
            value={newBenefit}
            onChange={(e) => setNewBenefit(e.target.value)}
            placeholder="Add a new benefit..."
            onKeyDown={(e) => e.key === "Enter" && addBenefit()}
          />
          <Button onClick={addBenefit} size="icon" variant="outline">
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </Card>

      {/* Brands worked with - Visual Logo Grid */}
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">Brands I've Worked With</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Add brands with their website URL to automatically display their logo.
        </p>

        {/* Logo Grid Display */}
        {brands.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mb-6">
            {brands.map((brand) => (
              <div key={brand.id} className="relative group">
                <div className="aspect-square rounded-lg bg-muted/30 flex items-center justify-center overflow-hidden border border-border">
                  <BrandLogo
                    name={brand.brand_name}
                    website={brand.website}
                    logoUrl={brand.logo_url}
                    size="lg"
                    className="w-full h-full"
                    noBorder
                    square
                  />
                </div>
                <p className="text-xs text-center mt-1.5 truncate text-muted-foreground">{brand.brand_name}</p>
                <button
                  onClick={() => removeBrand(brand.id)}
                  className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add Brand Form - Two Inputs */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1">
              <Input
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                placeholder="Brand name (e.g., Nike)"
                onKeyDown={(e) => e.key === "Enter" && addBrand()}
              />
            </div>
            <div className="flex-1 relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={newBrandUrl}
                onChange={(e) => setNewBrandUrl(e.target.value)}
                placeholder="Website (e.g., nike.com)"
                className="pl-10"
                onKeyDown={(e) => e.key === "Enter" && addBrand()}
              />
            </div>
            <Button onClick={addBrand} size="icon" variant="outline" className="shrink-0">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Enter the brand's website to automatically display their logo
          </p>
        </div>
      </Card>
    </div>
  );
};
