import { FileText, AlertTriangle, Target, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MilliePresetButtonsProps {
  onPresetClick: (prompt: string, topic: string) => void;
  className?: string;
  compact?: boolean;
  variant?: 'default' | 'sidebar';
}

const presets = [
  {
    icon: FileText,
    label: 'Review My Script',
    topic: 'script_review',
    prompt: "Review my script. Be direct - tell me what works, what's weak, and exactly how to fix it for better conversions.",
  },
  {
    icon: Target,
    label: 'CTA Optimization',
    topic: 'cta',
    prompt: "My CTA is weak. Give me 6 strong CTA options that will actually drive action for this type of content.",
  },
  {
    icon: AlertTriangle,
    label: 'Contract Red Flags',
    topic: 'contract',
    prompt: "I have a contract to review. What are the most dangerous clauses I should look for and how do I protect myself?",
  },
  {
    icon: MessageSquare,
    label: 'Brand Response',
    topic: 'brand_response',
    prompt: "A brand sent me feedback or revision requests. Help me respond professionally while protecting my interests.",
  },
];

export function MilliePresetButtons({ onPresetClick, className, compact, variant = 'default' }: MilliePresetButtonsProps) {
  if (variant === 'sidebar') {
    return (
      <div className={cn('space-y-1', className)}>
        {presets.map((preset) => (
          <button
            key={preset.topic}
            onClick={() => onPresetClick(preset.prompt, preset.topic)}
            className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[40px] rounded-lg text-sm transition-colors text-left touch-manipulation text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <preset.icon className="h-4 w-4 flex-shrink-0 text-primary" />
            <span className="flex-1 text-xs">{preset.label}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn('grid gap-2', compact ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1', className)}>
      {presets.map((preset) => (
        <Button
          key={preset.topic}
          variant="outline"
          className={cn(
            "justify-start gap-2 h-auto text-left whitespace-normal",
            compact ? "py-3 px-4 min-h-[60px]" : "py-3 px-4"
          )}
          onClick={() => onPresetClick(preset.prompt, preset.topic)}
        >
          <preset.icon className="h-4 w-4 flex-shrink-0 text-primary" />
          <span className="text-sm leading-tight">{preset.label}</span>
        </Button>
      ))}
    </div>
  );
}
