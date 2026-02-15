import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Loader2, Image, X } from "lucide-react";
import type { PortfolioData } from "@/pages/PortfolioEdit";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface DesignTabProps {
  portfolio: PortfolioData;
  onSave: (updates: Partial<PortfolioData>) => Promise<void>;
  saving: boolean;
}

const COLOR_PRESETS = [
  { primary: "#D4A574", accent: "#A67C52", name: "Warm Terra" },
  { primary: "#9CAF88", accent: "#6B8E5E", name: "Soft Sage" },
  { primary: "#E8C4C4", accent: "#C9A0A0", name: "Muted Blush" },
  { primary: "#D4C5B5", accent: "#A69580", name: "Sandy Beige" },
  { primary: "#B8C5D6", accent: "#7A8FA6", name: "Dusty Blue" },
  { primary: "#C9B8D9", accent: "#9A7FB8", name: "Soft Lavender" },
];

const FONTS = [
  { value: "Poppins", label: "Poppins", style: "Modern & Clean" },
  { value: "Playfair Display", label: "Playfair Display", style: "Elegant Serif" },
  { value: "Inter", label: "Inter", style: "Professional" },
  { value: "Montserrat", label: "Montserrat", style: "Bold & Modern" },
  { value: "DM Sans", label: "DM Sans", style: "Geometric" },
  { value: "Space Grotesk", label: "Space Grotesk", style: "Contemporary" },
  { value: "Lora", label: "Lora", style: "Classic Serif" },
  { value: "Raleway", label: "Raleway", style: "Sleek & Stylish" },
  { value: "Nunito", label: "Nunito", style: "Friendly & Rounded" },
  { value: "Oswald", label: "Oswald", style: "Bold Headlines" },
  { value: "Merriweather", label: "Merriweather", style: "Readable Serif" },
  { value: "Quicksand", label: "Quicksand", style: "Soft & Modern" },
  { value: "Cormorant Garamond", label: "Cormorant Garamond", style: "Luxury Serif" },
  { value: "Work Sans", label: "Work Sans", style: "Clean Sans" },
];

type ImageType = "header" | "avatar";

export const DesignTab = ({ portfolio, onSave, saving }: DesignTabProps) => {
  const [primaryColor, setPrimaryColor] = useState(portfolio.primary_color || "#FDB4D0");
  const [accentColor, setAccentColor] = useState(portfolio.accent_color || "#EC4899");
  const [headingFont, setHeadingFont] = useState(portfolio.heading_font || "Poppins");
  const [bodyFont, setBodyFont] = useState(portfolio.body_font || "Inter");
  const [headerImageUrl, setHeaderImageUrl] = useState(portfolio.header_image_url || "");
  const [avatarUrl, setAvatarUrl] = useState(portfolio.avatar_url || "");
  const [uploading, setUploading] = useState<ImageType | null>(null);

  const handleSave = async () => {
    await onSave({
      primary_color: primaryColor,
      accent_color: accentColor,
      heading_font: headingFont,
      body_font: bodyFont,
      header_image_url: headerImageUrl || null,
      avatar_url: avatarUrl || null,
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, imageType: ImageType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setUploading(imageType);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) {
        toast.error("Please sign in again to upload images");
        return;
      }

      const fileExt = file.name.split(".").pop();
      const fileName = `${portfolio.id}-${imageType}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("portfolio-avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("portfolio-avatars")
        .getPublicUrl(filePath);

      // Add cache-busting timestamp to force browser to reload new image
      const cacheBustedUrl = `${publicUrl}?t=${Date.now()}`;

      if (imageType === "header") {
        setHeaderImageUrl(cacheBustedUrl);
        await onSave({ header_image_url: cacheBustedUrl });
      } else if (imageType === "avatar") {
        setAvatarUrl(cacheBustedUrl);
        await onSave({ avatar_url: cacheBustedUrl });
      }

      toast.success("Image uploaded!");
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error("Failed to upload image");
    } finally {
      setUploading(null);
    }
  };

  const removeImage = async (imageType: ImageType) => {
    if (imageType === "header") {
      setHeaderImageUrl("");
      await onSave({ header_image_url: null });
    } else if (imageType === "avatar") {
      setAvatarUrl("");
      await onSave({ avatar_url: null });
    }
  };

  const renderImageUploader = (
    imageType: ImageType,
    imageUrl: string,
    label: string,
    description: string,
    aspectClass: string = "h-40"
  ) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <p className="text-xs text-muted-foreground mb-2">{description}</p>
      {imageUrl ? (
        <div className="relative rounded-lg overflow-hidden">
          <img src={imageUrl} alt={label} className={cn("w-full object-cover", aspectClass)} />
          <Button
            variant="destructive"
            size="icon"
            className="absolute top-2 right-2"
            onClick={() => removeImage(imageType)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <label className={cn(
          "flex flex-col items-center justify-center w-full border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 transition-colors bg-secondary/30",
          aspectClass
        )}>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => handleImageUpload(e, imageType)}
            className="hidden"
            disabled={uploading === imageType}
          />
          {uploading === imageType ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : (
            <>
              <Image className="h-6 w-6 text-muted-foreground mb-1" />
              <span className="text-xs text-muted-foreground">Click to upload</span>
            </>
          )}
        </label>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Image Uploads */}
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">Portfolio Images</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Add a header banner and profile photo for your portfolio.
        </p>
        <div className="grid gap-6 sm:grid-cols-2">
          {renderImageUploader(
            "header",
            headerImageUrl,
            "Header Banner",
            "Full-width banner image (1200x400px recommended)",
            "h-32"
          )}
          {renderImageUploader(
            "avatar",
            avatarUrl,
            "Profile Photo",
            "Square photo works best (400x400px)",
            "h-32"
          )}
        </div>
      </Card>

      {/* Color Customization */}
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">Color Palette</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Choose colors that match your brand.
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_PRESETS.map((preset, index) => (
            <button
              key={index}
              onClick={() => {
                setPrimaryColor(preset.primary);
                setAccentColor(preset.accent);
              }}
              className={cn(
                "p-4 rounded-lg border-2 transition-all text-left",
                primaryColor === preset.primary && accentColor === preset.accent
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-border hover:border-primary/50"
              )}
            >
              <div className="flex gap-2 mb-2">
                <div className="h-8 w-8 rounded-full" style={{ backgroundColor: preset.primary }} />
                <div className="h-8 w-8 rounded-full" style={{ backgroundColor: preset.accent }} />
              </div>
              <span className="text-sm font-medium">{preset.name}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 pt-6 border-t">
          <p className="text-sm font-medium mb-4">Or use custom colors:</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="primaryColor">Primary Color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  id="primaryColor"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-14 rounded border cursor-pointer"
                />
                <div className="flex-1 flex items-center px-3 bg-secondary rounded text-sm font-mono">
                  {primaryColor.toUpperCase()}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="accentColor">Accent Color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  id="accentColor"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-10 w-14 rounded border cursor-pointer"
                />
                <div className="flex-1 flex items-center px-3 bg-secondary rounded text-sm font-mono">
                  {accentColor.toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Font Selection */}
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">Typography</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Choose fonts that represent your style.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Heading Font</Label>
            <Select value={headingFont} onValueChange={setHeadingFont}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONTS.map((font) => (
                  <SelectItem key={font.value} value={font.value}>
                    <span className="flex items-center justify-between gap-2">
                      <span style={{ fontFamily: font.value }}>{font.label}</span>
                      <span className="text-xs text-muted-foreground">{font.style}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-2xl font-bold mt-2" style={{ fontFamily: headingFont }}>
              {portfolio.display_name || "Your Name"}
            </p>
          </div>

          <div className="space-y-2">
            <Label>Body Font</Label>
            <Select value={bodyFont} onValueChange={setBodyFont}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FONTS.map((font) => (
                  <SelectItem key={font.value} value={font.value}>
                    <span className="flex items-center justify-between gap-2">
                      <span style={{ fontFamily: font.value }}>{font.label}</span>
                      <span className="text-xs text-muted-foreground">{font.style}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm mt-2" style={{ fontFamily: bodyFont }}>
              This is how your body text will look on your portfolio.
            </p>
          </div>
        </div>
      </Card>

      <Button onClick={handleSave} disabled={saving} size="lg">
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        Save Design Changes
      </Button>
    </div>
  );
};