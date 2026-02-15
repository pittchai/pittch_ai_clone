import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, HelpCircle, ExternalLink } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface PaymentMethodInputProps {
  name: string;
  label: string;
  placeholder: string;
  value: string;
  enabled: boolean;
  onValueChange: (value: string) => void;
  onEnabledChange: (enabled: boolean) => void;
  helperSteps: string[];
  helperLink?: string;
  helperLinkText?: string;
  icon?: React.ReactNode;
  note?: string;
}

export function PaymentMethodInput({
  name,
  label,
  placeholder,
  value,
  enabled,
  onValueChange,
  onEnabledChange,
  helperSteps,
  helperLink,
  helperLinkText,
  icon,
  note
}: PaymentMethodInputProps) {
  const [isHelperOpen, setIsHelperOpen] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <Label>{label}</Label>
        </div>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} />
      </div>
      {enabled && (
        <div className="space-y-2">
          <Input 
            placeholder={placeholder}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
          />
          {note && (
            <p className="text-xs text-amber-600">{note}</p>
          )}
          <Collapsible open={isHelperOpen} onOpenChange={setIsHelperOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground p-0 h-auto">
                <HelpCircle className="h-3 w-3 mr-1" />
                How to generate your {label} link
                {isHelperOpen ? <ChevronUp className="h-3 w-3 ml-1" /> : <ChevronDown className="h-3 w-3 ml-1" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
                <ol className="list-decimal list-inside space-y-1">
                  {helperSteps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
                {helperLink && (
                  <a 
                    href={helperLink} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-primary hover:underline mt-2"
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    {helperLinkText || "Learn more"}
                  </a>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>
      )}
    </div>
  );
}
