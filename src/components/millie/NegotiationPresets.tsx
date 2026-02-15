import { DollarSign, Video, Clock, Ghost, Zap, Building2, HelpCircle, Film, FileQuestion, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface NegotiationPresetsProps {
  onSelect: (template: string) => void;
}

const presets = [
  {
    id: 'lowball',
    icon: DollarSign,
    label: 'Lowball Rate',
    description: 'Counter a low offer',
    template: `Analyze this offer. Identify the manipulation, leverage, and proper counter rate. Then write the exact message I should send back.

Offer:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'free-usage',
    icon: Video,
    label: 'Free Ad Usage',
    description: 'They want free ads',
    template: `Brand wants ad usage for free. Evaluate how bad this is and give me the proper counter including ad usage rates + message.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'too-many',
    icon: Film,
    label: 'Too Many Deliverables',
    description: 'Scope creep',
    template: `Brand is asking for too many deliverables. Tell me how to reduce scope without lowering price. Provide exact message.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'ghosting',
    icon: Ghost,
    label: 'Ghosting',
    description: 'No response',
    template: `Brand hasn't responded in X days. Tell me if I should follow up, wait, or walk away. Write the exact follow-up message in Millie's tone.

Context:
[PASTE YOUR LAST MESSAGE AND HOW LONG IT'S BEEN]`,
  },
  {
    id: 'rush',
    icon: Zap,
    label: 'Rush Turnaround',
    description: 'Fast deadline',
    template: `Brand wants a fast turnaround. Evaluate leverage and help me raise my rate for rush fees. Provide exact message.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'agency',
    icon: Building2,
    label: 'Agency Manipulation',
    description: 'Detect games',
    template: `Analyze this agency message for manipulation. Tell me what game they're playing. Then give me the best counter.

Message:
[PASTE AGENCY MESSAGE HERE]`,
  },
  {
    id: 'no-budget',
    icon: HelpCircle,
    label: 'No Budget Shared',
    description: 'Force clarity',
    template: `Brand refused to share budget. Tell me how to force clarity without sounding hostile. Provide the message.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'trial-video',
    icon: Film,
    label: 'Trial Video Request',
    description: 'Wants free sample',
    template: `Brand wants a test video or sample. Classify risk level and generate the correct refusal and alternative.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'hidden-contract',
    icon: FileQuestion,
    label: 'Hidden Contract',
    description: 'No terms shared',
    template: `Brand wants me to agree before sending contract. Flag risks and give me a message that protects me.

Message:
[PASTE BRAND MESSAGE HERE]`,
  },
  {
    id: 'raise-rate',
    icon: TrendingUp,
    label: 'Raise My Rate',
    description: 'Increase price',
    template: `Help me raise my rate confidently. Evaluate the context and give me the best script.

Context:
[DESCRIBE THE SITUATION - WHAT RATE DID THEY OFFER, WHAT DO YOU WANT]`,
  },
];

export function NegotiationPresets({ onSelect }: NegotiationPresetsProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick Templates</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {presets.map((preset) => (
            <Button
              key={preset.id}
              variant="outline"
              className="h-auto flex-col items-start p-2 sm:p-3 text-left hover:bg-muted/50 min-w-0 overflow-hidden"
              onClick={() => onSelect(preset.template)}
            >
              <preset.icon className="h-4 w-4 mb-1 text-muted-foreground flex-shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium leading-tight truncate w-full">{preset.label}</span>
              <span className="text-[9px] sm:text-[10px] text-muted-foreground leading-tight mt-0.5 truncate w-full">{preset.description}</span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
