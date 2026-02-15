import { Badge } from "@/components/ui/badge";
import { Mail, Check, AlertCircle, MailWarning, Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export type EmailReplyStatus = 'sent' | 'replied' | 'auto_reply' | 'bounced' | null;

interface EmailStatusBadgeProps {
  status: EmailReplyStatus;
  snippet?: string | null;
  className?: string;
}

export function EmailStatusBadge({ status, snippet, className }: EmailStatusBadgeProps) {
  const config = {
    sent: {
      label: 'Sent',
      icon: Mail,
      variant: 'secondary' as const,
      className: 'bg-muted text-muted-foreground',
    },
    replied: {
      label: 'Replied',
      icon: Check,
      variant: 'default' as const,
      className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    },
    auto_reply: {
      label: 'Auto-Reply',
      icon: Clock,
      variant: 'outline' as const,
      className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
    },
    bounced: {
      label: 'Bounced',
      icon: AlertCircle,
      variant: 'destructive' as const,
      className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    },
  };

  // Default to sent if no status
  const statusKey = status || 'sent';
  const statusConfig = config[statusKey];
  const Icon = statusConfig.icon;

  const badge = (
    <Badge 
      variant={statusConfig.variant} 
      className={`${statusConfig.className} ${className || ''} flex items-center gap-1`}
    >
      <Icon className="h-3 w-3" />
      {statusConfig.label}
    </Badge>
  );

  if (snippet && (status === 'replied' || status === 'auto_reply')) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            {badge}
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <p className="text-sm">{snippet}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return badge;
}

export function EmailStatusIcon({ status }: { status: EmailReplyStatus }) {
  const config = {
    sent: { icon: Mail, className: 'text-muted-foreground' },
    replied: { icon: Check, className: 'text-green-600' },
    auto_reply: { icon: Clock, className: 'text-amber-600' },
    bounced: { icon: AlertCircle, className: 'text-red-600' },
  };

  const statusKey = status || 'sent';
  const statusConfig = config[statusKey];
  const Icon = statusConfig.icon;

  return <Icon className={`h-4 w-4 ${statusConfig.className}`} />;
}
