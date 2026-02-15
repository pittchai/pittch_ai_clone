import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { Eye, Users, Mail, Clock, Play, MousePointerClick, Loader2, Smartphone, Monitor, Tablet } from "lucide-react";
import { SiInstagram, SiTiktok, SiYoutube } from "@icons-pack/react-simple-icons";
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

interface AnalyticsTabProps {
  portfolioId: string;
}

interface AnalyticsData {
  totalViews: number;
  uniqueVisitors: number;
  contactClicks: number;
  avgDuration: number;
  viewsOverTime: { date: string; views: number }[];
  socialClicks: { instagram: number; tiktok: number; youtube: number };
  videoPlays: { videoId: string; title: string; plays: number }[];
  deviceBreakdown: { name: string; value: number; color: string }[];
}

const DEVICE_COLORS = {
  desktop: 'hsl(var(--primary))',
  mobile: 'hsl(var(--accent))',
  tablet: 'hsl(var(--muted-foreground))',
};

const formatDuration = (ms: number): string => {
  if (!ms || ms === 0) return '0s';
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
};

export const AnalyticsTab = ({ portfolioId }: AnalyticsTabProps) => {
  const [period, setPeriod] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetchAnalytics();
  }, [portfolioId, period]);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const now = new Date();
      let startDate: Date;
      
      switch (period) {
        case '7d':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30d':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '90d':
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      }

      // Fetch views
      const { data: views, error: viewsError } = await supabase
        .from('portfolio_views')
        .select('*')
        .eq('portfolio_id', portfolioId)
        .gte('viewed_at', startDate.toISOString());

      if (viewsError) throw viewsError;

      // Fetch events
      const { data: events, error: eventsError } = await supabase
        .from('portfolio_events')
        .select('*')
        .eq('portfolio_id', portfolioId)
        .gte('created_at', startDate.toISOString());

      if (eventsError) throw eventsError;

      // Calculate metrics
      const totalViews = views?.length || 0;
      const uniqueVisitors = new Set(views?.map(v => v.visitor_id)).size;
      
      const durations = views?.filter(v => v.session_duration_ms).map(v => v.session_duration_ms) || [];
      const avgDuration = durations.length > 0 
        ? durations.reduce((a, b) => a + (b || 0), 0) / durations.length 
        : 0;

      // Contact clicks
      const contactClicks = events?.filter(e => e.event_type === 'contact_click').length || 0;

      // Social clicks breakdown
      const socialEvents = events?.filter(e => e.event_type === 'social_click') || [];
      const socialClicks = {
        instagram: socialEvents.filter(e => (e.event_data as { platform?: string })?.platform === 'instagram').length,
        tiktok: socialEvents.filter(e => (e.event_data as { platform?: string })?.platform === 'tiktok').length,
        youtube: socialEvents.filter(e => (e.event_data as { platform?: string })?.platform === 'youtube').length,
      };

      // Video plays
      const videoEvents = events?.filter(e => e.event_type === 'video_play') || [];
      const videoPlayCounts: Record<string, number> = {};
      videoEvents.forEach(e => {
        const videoId = (e.event_data as { videoId?: string })?.videoId || 'unknown';
        videoPlayCounts[videoId] = (videoPlayCounts[videoId] || 0) + 1;
      });
      const videoPlays = Object.entries(videoPlayCounts)
        .map(([videoId, plays]) => ({ videoId, title: `Video`, plays }))
        .sort((a, b) => b.plays - a.plays)
        .slice(0, 5);

      // Device breakdown
      const deviceCounts: Record<string, number> = { desktop: 0, mobile: 0, tablet: 0 };
      views?.forEach(v => {
        const device = v.device_type || 'desktop';
        deviceCounts[device] = (deviceCounts[device] || 0) + 1;
      });
      const deviceBreakdown = Object.entries(deviceCounts)
        .filter(([_, value]) => value > 0)
        .map(([name, value]) => ({
          name: name.charAt(0).toUpperCase() + name.slice(1),
          value,
          color: DEVICE_COLORS[name as keyof typeof DEVICE_COLORS] || DEVICE_COLORS.desktop,
        }));

      // Views over time
      const viewsByDate: Record<string, number> = {};
      const dayCount = period === '7d' ? 7 : period === '30d' ? 30 : 90;
      
      for (let i = dayCount - 1; i >= 0; i--) {
        const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dateStr = date.toISOString().split('T')[0];
        viewsByDate[dateStr] = 0;
      }
      
      views?.forEach(v => {
        const dateStr = new Date(v.viewed_at).toISOString().split('T')[0];
        if (viewsByDate[dateStr] !== undefined) {
          viewsByDate[dateStr]++;
        }
      });
      
      const viewsOverTime = Object.entries(viewsByDate).map(([date, views]) => ({
        date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        views,
      }));

      setAnalytics({
        totalViews,
        uniqueVisitors,
        contactClicks,
        avgDuration,
        viewsOverTime,
        socialClicks,
        videoPlays,
        deviceBreakdown,
      });
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No analytics data available yet.</p>
        <p className="text-sm text-muted-foreground mt-2">Analytics will appear once your portfolio gets visitors.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period selector */}
      <Tabs value={period} onValueChange={setPeriod}>
        <TabsList>
          <TabsTrigger value="7d">7 Days</TabsTrigger>
          <TabsTrigger value="30d">30 Days</TabsTrigger>
          <TabsTrigger value="90d">90 Days</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Eye className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Views</p>
                <p className="text-2xl font-bold">{analytics.totalViews}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent/10">
                <Users className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Unique Visitors</p>
                <p className="text-2xl font-bold">{analytics.uniqueVisitors}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Mail className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Contact Clicks</p>
                <p className="text-2xl font-bold">{analytics.contactClicks}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <Clock className="h-5 w-5 text-orange-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg. Time</p>
                <p className="text-2xl font-bold">{formatDuration(analytics.avgDuration)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Views Over Time Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Views Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          {analytics.viewsOverTime.some(d => d.views > 0) ? (
            <ChartContainer config={{ views: { label: "Views", color: "hsl(var(--primary))" } }} className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.viewsOverTime}>
                  <defs>
                    <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area 
                    type="monotone" 
                    dataKey="views" 
                    stroke="hsl(var(--primary))" 
                    fillOpacity={1} 
                    fill="url(#colorViews)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground">
              No views data yet
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Social Clicks */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MousePointerClick className="h-5 w-5" />
              Social Link Clicks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-pink-500/10">
                    <SiInstagram className="h-4 w-4 text-pink-500" />
                  </div>
                  <span>Instagram</span>
                </div>
                <span className="font-semibold">{analytics.socialClicks.instagram}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-black/10 dark:bg-white/10">
                    <SiTiktok className="h-4 w-4" />
                  </div>
                  <span>TikTok</span>
                </div>
                <span className="font-semibold">{analytics.socialClicks.tiktok}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-red-500/10">
                    <SiYoutube className="h-4 w-4 text-red-500" />
                  </div>
                  <span>YouTube</span>
                </div>
                <span className="font-semibold">{analytics.socialClicks.youtube}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Video Plays */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Play className="h-5 w-5" />
              Video Plays
            </CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.videoPlays.length > 0 ? (
              <div className="space-y-3">
                {analytics.videoPlays.map((video, idx) => (
                  <div key={video.videoId} className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Video {idx + 1}</span>
                    <span className="font-semibold">{video.plays} plays</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No video plays yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Device Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Visitors by Device</CardTitle>
        </CardHeader>
        <CardContent>
          {analytics.deviceBreakdown.length > 0 ? (
            <div className="flex items-center gap-8">
              <div className="w-32 h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.deviceBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={25}
                      outerRadius={50}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {analytics.deviceBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-3">
                {analytics.deviceBreakdown.map((device) => (
                  <div key={device.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {device.name === 'Desktop' && <Monitor className="h-4 w-4 text-muted-foreground" />}
                      {device.name === 'Mobile' && <Smartphone className="h-4 w-4 text-muted-foreground" />}
                      {device.name === 'Tablet' && <Tablet className="h-4 w-4 text-muted-foreground" />}
                      <span>{device.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: device.color }} />
                      <span className="font-semibold">{device.value}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No device data yet</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
