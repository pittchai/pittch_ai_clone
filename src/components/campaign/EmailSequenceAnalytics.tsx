import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Mail, Eye, MessageSquare, Clock, CheckCircle, MousePointerClick } from "lucide-react";

interface SequenceStats {
  step: number;
  total: number;
  sent: number;
  opened: number;
  replied: number;
  pending: number;
  clicks: number;
}

interface EmailSequenceAnalyticsProps {
  campaignId: string;
  refreshTrigger?: number;
}

const EmailSequenceAnalytics = ({ campaignId, refreshTrigger }: EmailSequenceAnalyticsProps) => {
  const [stats, setStats] = useState<SequenceStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [totals, setTotals] = useState({
    sent: 0,
    opened: 0,
    replied: 0,
    pending: 0,
    clicks: 0,
  });

  useEffect(() => {
    const fetchAnalytics = async () => {
      // Fetch email sequences
      const { data: emailData, error } = await supabase
        .from('email_sequences')
        .select('id, sequence_step, sent_at, opened_at, replied_at, scheduled_at')
        .eq('campaign_id', campaignId);

      if (error) {
        console.error('Error fetching analytics:', error);
        setLoading(false);
        return;
      }

      // Fetch clicks for all email sequences in this campaign
      const emailIds = emailData?.map(e => e.id) || [];
      let clicksMap = new Map<string, number>();
      
      if (emailIds.length > 0) {
        const { data: clicksData } = await supabase
          .from('email_clicks')
          .select('email_sequence_id')
          .in('email_sequence_id', emailIds);
        
        clicksData?.forEach(click => {
          const current = clicksMap.get(click.email_sequence_id) || 0;
          clicksMap.set(click.email_sequence_id, current + 1);
        });
      }

      // Group by sequence step
      const stepMap = new Map<number, SequenceStats>();
      
      emailData?.forEach((email) => {
        const step = email.sequence_step;
        if (!stepMap.has(step)) {
          stepMap.set(step, {
            step,
            total: 0,
            sent: 0,
            opened: 0,
            replied: 0,
            pending: 0,
            clicks: 0,
          });
        }
        
        const stepStats = stepMap.get(step)!;
        stepStats.total++;
        
        if (email.sent_at) {
          stepStats.sent++;
          if (email.opened_at) stepStats.opened++;
          if (email.replied_at) stepStats.replied++;
          stepStats.clicks += clicksMap.get(email.id) || 0;
        } else if (email.scheduled_at) {
          stepStats.pending++;
        }
      });

      const sortedStats = Array.from(stepMap.values()).sort((a, b) => a.step - b.step);
      setStats(sortedStats);

      // Calculate totals
      const totalSent = sortedStats.reduce((acc, s) => acc + s.sent, 0);
      const totalOpened = sortedStats.reduce((acc, s) => acc + s.opened, 0);
      const totalReplied = sortedStats.reduce((acc, s) => acc + s.replied, 0);
      const totalPending = sortedStats.reduce((acc, s) => acc + s.pending, 0);
      const totalClicks = sortedStats.reduce((acc, s) => acc + s.clicks, 0);
      
      setTotals({
        sent: totalSent,
        opened: totalOpened,
        replied: totalReplied,
        pending: totalPending,
        clicks: totalClicks,
      });

      setLoading(false);
    };

    fetchAnalytics();
  }, [campaignId, refreshTrigger]);

  if (loading) {
    return <div className="text-muted-foreground text-sm">Loading analytics...</div>;
  }

  if (stats.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p>No email sequences sent yet</p>
        <p className="text-sm mt-1">Send your first campaign to see analytics</p>
      </div>
    );
  }

  const openRate = totals.sent > 0 ? ((totals.opened / totals.sent) * 100).toFixed(1) : "0";
  const replyRate = totals.sent > 0 ? ((totals.replied / totals.sent) * 100).toFixed(1) : "0";
  const clickRate = totals.sent > 0 ? ((totals.clicks / totals.sent) * 100).toFixed(1) : "0";

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CheckCircle className="h-4 w-4" />
              <span className="text-xs">Sent</span>
            </div>
            <p className="text-2xl font-bold">{totals.sent}</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Eye className="h-4 w-4" />
              <span className="text-xs">Open Rate</span>
            </div>
            <p className="text-2xl font-bold">{openRate}%</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <MousePointerClick className="h-4 w-4" />
              <span className="text-xs">Click Rate</span>
            </div>
            <p className="text-2xl font-bold">{clickRate}%</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <MessageSquare className="h-4 w-4" />
              <span className="text-xs">Reply Rate</span>
            </div>
            <p className="text-2xl font-bold">{replyRate}%</p>
          </CardContent>
        </Card>
      </div>

    </div>
  );
};

export default EmailSequenceAnalytics;
