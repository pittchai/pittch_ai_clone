import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Clock, Mail, Wand2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { showAICreditError, showRateLimitError } from "@/hooks/useAICreditsError";

export interface EmailSequenceStep {
  id: string;
  subject: string;
  body: string;
  delayDays: number;
}

interface EmailSequenceBuilderProps {
  sequences: EmailSequenceStep[];
  onSequencesChange: (sequences: EmailSequenceStep[]) => void;
  maxSteps?: number;
  profile?: any;
  categories?: string[];
  contentTypes?: string[];
  initialSubject?: string;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

const EmailSequenceBuilder = ({
  sequences,
  onSequencesChange,
  maxSteps = 3,
  profile,
  categories = [],
  contentTypes = [],
  initialSubject = '',
}: EmailSequenceBuilderProps) => {
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const generateWithAI = async (stepId: string, stepIndex: number) => {
    setGeneratingId(stepId);
    try {
      const { data, error } = await supabase.functions.invoke('generate-email-template', {
        body: {
          type: 'followup',
          profile,
          categories,
          contentTypes,
          followUpNumber: stepIndex + 1,
          previousSubject: initialSubject,
        }
      });

      if (error) throw error;

      if (data.error) {
        if (data.error.toLowerCase().includes('credit') || data.error.toLowerCase().includes('exhausted')) {
          showAICreditError();
        } else if (data.error.toLowerCase().includes('rate limit')) {
          showRateLimitError();
        } else {
          toast.error(data.error);
        }
        return;
      }

      onSequencesChange(
        sequences.map((seq) =>
          seq.id === stepId
            ? { ...seq, subject: data.subject || seq.subject, body: data.body || seq.body }
            : seq
        )
      );
      toast.success('Follow-up email generated!');
    } catch (error: any) {
      console.error('Error generating follow-up:', error);
      toast.error(error.message || 'Failed to generate follow-up email');
    } finally {
      setGeneratingId(null);
    }
  };

  const addFollowUp = () => {
    if (sequences.length >= maxSteps) return;
    
    const lastDelay = sequences.length > 0 
      ? sequences[sequences.length - 1].delayDays 
      : 0;
    
    const newStep: EmailSequenceStep = {
      id: generateId(),
      subject: "",
      body: "",
      delayDays: lastDelay + 3,
    };
    
    onSequencesChange([...sequences, newStep]);
  };

  const updateStep = (id: string, field: keyof EmailSequenceStep, value: string | number) => {
    onSequencesChange(
      sequences.map((seq) =>
        seq.id === id ? { ...seq, [field]: value } : seq
      )
    );
  };

  const removeStep = (id: string) => {
    onSequencesChange(sequences.filter((seq) => seq.id !== id));
  };

  const delayOptions = [
    { value: "1", label: "1 day" },
    { value: "2", label: "2 days" },
    { value: "3", label: "3 days" },
    { value: "5", label: "5 days" },
    { value: "7", label: "1 week" },
    { value: "14", label: "2 weeks" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Follow-up Sequence</span>
          <Badge variant="secondary" className="text-xs">Pro</Badge>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addFollowUp}
          disabled={sequences.length >= maxSteps}
          className="gap-2 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Add Follow-up ({sequences.length}/{maxSteps})
        </Button>
      </div>

      {sequences.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground border border-dashed rounded-lg">
          <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No follow-up emails scheduled</p>
          <p className="text-xs">Add up to {maxSteps} automated follow-ups</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sequences.map((step, index) => (
            <Card key={step.id} className="p-3 sm:p-4 bg-muted/30">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    Follow-up {index + 1}
                  </Badge>
                  <Select
                    value={step.delayDays.toString()}
                    onValueChange={(value) =>
                      updateStep(step.id, "delayDays", parseInt(value))
                    }
                  >
                    <SelectTrigger className="w-[110px] sm:w-[120px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {delayOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          After {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => generateWithAI(step.id, index)}
                    disabled={generatingId === step.id}
                    className="h-8 gap-1 text-xs flex-1 sm:flex-initial"
                  >
                    {generatingId === step.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Wand2 className="h-3 w-3" />
                    )}
                    <span className="hidden xs:inline">{generatingId === step.id ? 'Generating...' : 'Generate'}</span>
                    <span className="xs:hidden">{generatingId === step.id ? '...' : 'AI'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeStep(step.id)}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label className="text-xs">Subject</Label>
                  <Input
                    value={step.subject}
                    onChange={(e) => updateStep(step.id, "subject", e.target.value)}
                    placeholder="Follow-up subject..."
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">Body</Label>
                  <Textarea
                    value={step.body}
                    onChange={(e) => updateStep(step.id, "body", e.target.value)}
                    placeholder="Follow-up email body..."
                    className="min-h-[80px] text-sm resize-none"
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {sequences.length > 0 && (
        <div className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg">
          <strong>Timeline:</strong> Initial email → {sequences.map((s, i) => (
            <span key={s.id}>
              {i > 0 && " → "}
              Follow-up {i + 1} (Day {s.delayDays})
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default EmailSequenceBuilder;
