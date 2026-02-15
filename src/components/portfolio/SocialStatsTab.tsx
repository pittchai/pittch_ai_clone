import { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, Loader2 } from "lucide-react";
import { SiInstagram, SiTiktok, SiYoutube } from "@icons-pack/react-simple-icons";
import type { PortfolioData } from "@/pages/PortfolioEdit";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { SaveStatusIndicator } from "./SaveStatusIndicator";

interface SocialStatsTabProps {
  portfolio: PortfolioData;
  onSave: (updates: Partial<PortfolioData>, options?: { quiet?: boolean }) => Promise<void>;
  saving: boolean;
}

export const SocialStatsTab = ({ portfolio, onSave, saving }: SocialStatsTabProps) => {
  const [instagramHandle, setInstagramHandle] = useState(portfolio.instagram_handle || "");
  const [instagramFollowers, setInstagramFollowers] = useState(
    portfolio.instagram_followers?.toString() || ""
  );
  const [tiktokHandle, setTiktokHandle] = useState(portfolio.tiktok_handle || "");
  const [tiktokFollowers, setTiktokFollowers] = useState(
    portfolio.tiktok_followers?.toString() || ""
  );
  const [youtubeHandle, setYoutubeHandle] = useState(portfolio.youtube_handle || "");
  const [youtubeSubscribers, setYoutubeSubscribers] = useState(
    portfolio.youtube_subscribers?.toString() || ""
  );
  const [engagementRate, setEngagementRate] = useState(
    portfolio.engagement_rate?.toString() || ""
  );
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const isInitialMount = useRef(true);

  // Debounced values for auto-save
  const debouncedInstagramHandle = useDebouncedValue(instagramHandle, 1500);
  const debouncedInstagramFollowers = useDebouncedValue(instagramFollowers, 1500);
  const debouncedTiktokHandle = useDebouncedValue(tiktokHandle, 1500);
  const debouncedTiktokFollowers = useDebouncedValue(tiktokFollowers, 1500);
  const debouncedYoutubeHandle = useDebouncedValue(youtubeHandle, 1500);
  const debouncedYoutubeSubscribers = useDebouncedValue(youtubeSubscribers, 1500);
  const debouncedEngagementRate = useDebouncedValue(engagementRate, 1500);

  // Auto-save effect
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    const hasChanges =
      debouncedInstagramHandle !== (portfolio.instagram_handle || "") ||
      debouncedInstagramFollowers !== (portfolio.instagram_followers?.toString() || "") ||
      debouncedTiktokHandle !== (portfolio.tiktok_handle || "") ||
      debouncedTiktokFollowers !== (portfolio.tiktok_followers?.toString() || "") ||
      debouncedYoutubeHandle !== (portfolio.youtube_handle || "") ||
      debouncedYoutubeSubscribers !== (portfolio.youtube_subscribers?.toString() || "") ||
      debouncedEngagementRate !== (portfolio.engagement_rate?.toString() || "");

    if (hasChanges) {
      setSaveStatus("saving");
      onSave({
        instagram_handle: debouncedInstagramHandle || null,
        instagram_followers: debouncedInstagramFollowers ? parseInt(debouncedInstagramFollowers) : null,
        tiktok_handle: debouncedTiktokHandle || null,
        tiktok_followers: debouncedTiktokFollowers ? parseInt(debouncedTiktokFollowers) : null,
        youtube_handle: debouncedYoutubeHandle || null,
        youtube_subscribers: debouncedYoutubeSubscribers ? parseInt(debouncedYoutubeSubscribers) : null,
        engagement_rate: debouncedEngagementRate ? parseFloat(debouncedEngagementRate) : null,
      }, { quiet: true }).then(() => {
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus("idle"), 2000);
      });
    }
  }, [
    debouncedInstagramHandle,
    debouncedInstagramFollowers,
    debouncedTiktokHandle,
    debouncedTiktokFollowers,
    debouncedYoutubeHandle,
    debouncedYoutubeSubscribers,
    debouncedEngagementRate,
  ]);

  const handleSave = async () => {
    await onSave({
      instagram_handle: instagramHandle || null,
      instagram_followers: instagramFollowers ? parseInt(instagramFollowers) : null,
      tiktok_handle: tiktokHandle || null,
      tiktok_followers: tiktokFollowers ? parseInt(tiktokFollowers) : null,
      youtube_handle: youtubeHandle || null,
      youtube_subscribers: youtubeSubscribers ? parseInt(youtubeSubscribers) : null,
      engagement_rate: engagementRate ? parseFloat(engagementRate) : null,
    });
  };

  const formatNumber = (value: string): string => {
    const num = parseInt(value.replace(/,/g, ""));
    if (isNaN(num)) return value;
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-lg">Social Media Stats</h3>
          <SaveStatusIndicator status={saveStatus} />
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          Add your social media profile URLs and follower counts to showcase your reach.
        </p>

        <div className="space-y-6">
          {/* Instagram */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 mb-4">
              <SiInstagram className="h-5 w-5 text-pink-500" />
              <span className="font-medium">Instagram</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="instagramHandle">Profile URL</Label>
                <Input
                  id="instagramHandle"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="https://instagram.com/yourusername"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="instagramFollowers">Followers</Label>
                <Input
                  id="instagramFollowers"
                  type="number"
                  value={instagramFollowers}
                  onChange={(e) => setInstagramFollowers(e.target.value)}
                  placeholder="10000"
                />
                {instagramFollowers && (
                  <p className="text-xs text-muted-foreground">
                    Displays as: {formatNumber(instagramFollowers)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* TikTok */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 mb-4">
              <SiTiktok className="h-5 w-5" />
              <span className="font-medium">TikTok</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tiktokHandle">Profile URL</Label>
                <Input
                  id="tiktokHandle"
                  value={tiktokHandle}
                  onChange={(e) => setTiktokHandle(e.target.value)}
                  placeholder="https://tiktok.com/@yourusername"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tiktokFollowers">Followers</Label>
                <Input
                  id="tiktokFollowers"
                  type="number"
                  value={tiktokFollowers}
                  onChange={(e) => setTiktokFollowers(e.target.value)}
                  placeholder="50000"
                />
                {tiktokFollowers && (
                  <p className="text-xs text-muted-foreground">
                    Displays as: {formatNumber(tiktokFollowers)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* YouTube */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 mb-4">
              <SiYoutube className="h-5 w-5 text-red-500" />
              <span className="font-medium">YouTube</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="youtubeHandle">Channel URL</Label>
                <Input
                  id="youtubeHandle"
                  value={youtubeHandle}
                  onChange={(e) => setYoutubeHandle(e.target.value)}
                  placeholder="https://youtube.com/@yourchannel"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="youtubeSubscribers">Subscribers</Label>
                <Input
                  id="youtubeSubscribers"
                  type="number"
                  value={youtubeSubscribers}
                  onChange={(e) => setYoutubeSubscribers(e.target.value)}
                  placeholder="100000"
                />
                {youtubeSubscribers && (
                  <p className="text-xs text-muted-foreground">
                    Displays as: {formatNumber(youtubeSubscribers)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Engagement Rate */}
          <div className="p-4 border rounded-lg">
            <div className="flex items-center gap-2 mb-4">
              <span className="font-medium">📊 Engagement Rate</span>
            </div>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="engagementRate">Average Engagement Rate (%)</Label>
              <div className="relative">
                <Input
                  id="engagementRate"
                  type="number"
                  step="0.1"
                  value={engagementRate}
                  onChange={(e) => setEngagementRate(e.target.value)}
                  placeholder="4.5"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Calculate: (Likes + Comments) / Followers × 100
              </p>
            </div>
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
    </div>
  );
};
