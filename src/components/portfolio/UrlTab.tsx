import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, Check, X, Link, Copy, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { toast } from "sonner";

interface UrlTabProps {
  portfolio: {
    id: string;
    slug: string;
    is_published: boolean;
  };
  onSave: (updates: { slug: string }) => Promise<void>;
  saving: boolean;
}

const RESERVED_SLUGS = ['admin', 'api', 'edit', 'signup', 'login', 'settings', 'dashboard', 'portfolio', 'new', 'create'];

export const UrlTab = ({ portfolio, onSave, saving }: UrlTabProps) => {
  const [slug, setSlug] = useState(portfolio.slug);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  
  const debouncedSlug = useDebouncedValue(slug, 500);
  
  const validateSlug = (value: string): string | null => {
    if (!value) return "URL is required";
    if (value.length < 3) return "URL must be at least 3 characters";
    if (value.length > 50) return "URL must be less than 50 characters";
    if (!/^[a-z0-9-]+$/.test(value)) return "Only lowercase letters, numbers, and hyphens allowed";
    if (value.startsWith('-')) return "Cannot start with a hyphen";
    if (value.endsWith('-')) return "Cannot end with a hyphen";
    if (value.includes('--')) return "Cannot have consecutive hyphens";
    if (RESERVED_SLUGS.includes(value)) return "This URL is reserved";
    return null;
  };
  
  const handleSlugChange = (value: string) => {
    const sanitized = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setSlug(sanitized);
    setValidationError(validateSlug(sanitized));
    setIsAvailable(null);
  };
  
  useEffect(() => {
    const checkAvailability = async () => {
      const error = validateSlug(debouncedSlug);
      if (error) {
        setIsAvailable(null);
        return;
      }
      
      if (debouncedSlug === portfolio.slug) {
        setIsAvailable(true);
        return;
      }
      
      setChecking(true);
      try {
        const { data, error: queryError } = await supabase
          .from("creator_portfolios")
          .select("id")
          .eq("slug", debouncedSlug)
          .maybeSingle();
        
        if (queryError) throw queryError;
        setIsAvailable(data === null);
      } catch (err) {
        console.error("Error checking slug availability:", err);
        setIsAvailable(null);
      } finally {
        setChecking(false);
      }
    };
    
    checkAvailability();
  }, [debouncedSlug, portfolio.slug]);
  
  const handleSave = async () => {
    if (validationError || !isAvailable) return;
    
    try {
      await onSave({ slug });
      toast.success("Portfolio URL updated!");
    } catch (error: any) {
      if (error?.code === '23505') {
        toast.error("This URL was just taken. Please choose a different one.");
        setIsAvailable(false);
      } else {
        toast.error("Failed to update URL");
      }
    }
  };
  
  const copyUrl = () => {
    const fullUrl = `https://pittch.ai/portfolio/${slug}`;
    navigator.clipboard.writeText(fullUrl);
    toast.success("URL copied to clipboard!");
  };
  
  const previewUrl = () => {
    window.open(`/portfolio/${slug}`, '_blank');
  };
  
  const hasChanges = slug !== portfolio.slug;
  const canSave = hasChanges && !validationError && isAvailable && !checking;
  
  return (
    <div className="space-y-6 p-4 md:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Link className="h-5 w-5" />
            Your Portfolio URL
          </CardTitle>
          <CardDescription>
            This is the link you'll share with brands and include in your bio
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="slug">Portfolio Address</Label>
            <div className="flex items-center gap-0">
              <div className="flex items-center h-10 px-3 bg-muted border border-r-0 rounded-l-md text-sm text-muted-foreground whitespace-nowrap">
                pittch.ai/portfolio/
              </div>
              <div className="relative flex-1">
                <Input
                  id="slug"
                  value={slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  placeholder="your-name"
                  className="rounded-l-none pr-10"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {checking && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                  {!checking && isAvailable === true && !validationError && (
                    <Check className="h-4 w-4 text-green-500" />
                  )}
                  {!checking && isAvailable === false && (
                    <X className="h-4 w-4 text-destructive" />
                  )}
                </div>
              </div>
            </div>
            
            {/* Status messages */}
            {validationError && (
              <p className="text-sm text-destructive">{validationError}</p>
            )}
            {!validationError && !checking && isAvailable === true && hasChanges && (
              <p className="text-sm text-emerald-600 dark:text-emerald-400">✓ This URL is available</p>
            )}
            {!validationError && !checking && isAvailable === false && (
              <p className="text-sm text-destructive">✗ This URL is already taken</p>
            )}
          </div>
          
          {/* URL Rules */}
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <p className="text-sm font-medium">URL Rules:</p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
              <li>Only lowercase letters, numbers, and hyphens</li>
              <li>Between 3-50 characters</li>
              <li>Cannot start or end with a hyphen</li>
            </ul>
          </div>
          
          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={handleSave}
              disabled={!canSave || saving}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save URL"
              )}
            </Button>
            
            {portfolio.is_published && (
              <>
                <Button variant="outline" onClick={copyUrl}>
                  <Copy className="h-4 w-4 mr-2" />
                  Copy Link
                </Button>
                <Button variant="outline" onClick={previewUrl}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
