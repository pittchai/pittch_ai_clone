import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Wand2, Code, Target, Zap, Search, Award, BookOpen, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CampaignEmailProps {
  formData: any;
  setFormData: (data: any) => void;
  profile: any;
}

const EMAIL_TEMPLATES = [
  {
    id: "initial-outreach",
    name: "Initial Outreach",
    description: "A professional first contact sequence with follow-up",
    icon: Target,
    steps: 2,
    style: "Professional and warm introduction focusing on establishing connection"
  },
  {
    id: "value-first",
    name: "Value-First Approach",
    description: "Focuses on delivering immediate value before asking for anything",
    icon: Zap,
    steps: 2,
    style: "Lead with specific value and ideas for the brand before any ask"
  },
  {
    id: "problem-solution",
    name: "Problem-Solution",
    description: "Identifies a specific problem and offers a solution",
    icon: Search,
    steps: 2,
    style: "Identify a brand pain point and position your content as the solution"
  },
  {
    id: "social-proof",
    name: "Social Proof",
    description: "Leverages existing success stories and testimonials",
    icon: Award,
    steps: 2,
    style: "Highlight past brand collaborations, results, and testimonials"
  },
  {
    id: "educational",
    name: "Educational Approach",
    description: "Provides valuable insights and education before pitching",
    icon: BookOpen,
    steps: 2,
    style: "Share industry insights or trends before introducing yourself"
  }
];

const CampaignEmail = ({ formData, setFormData, profile }: CampaignEmailProps) => {
  const [generating, setGenerating] = useState(false);
  const [showMergeTags, setShowMergeTags] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  const mergeTags = [
    { tag: "{{creator_name}}", description: "Your name" },
    { tag: "{{category}}", description: "Campaign category" },
    { tag: "{{brand_name}}", description: "Brand company name" },
    { tag: "{{decision_maker}}", description: "Contact person name" }
  ];

  const handleGenerateWithAI = async () => {
    if (!profile || !formData.selectedCategories.length) {
      toast.error("Please complete Basic Info first");
      return;
    }

    const template = EMAIL_TEMPLATES.find(t => t.id === selectedTemplate);

    setGenerating(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { data, error } = await supabase.functions.invoke('generate-email-template', {
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        body: {
          profile,
          categories: formData.selectedCategories,
          contentTypes: formData.contentTypes,
          pricing: formData.pricing,
          dealRange: {
            min: formData.dealMinValue,
            max: formData.dealMaxValue
          },
          templateStyle: template ? {
            id: template.id,
            name: template.name,
            style: template.style
          } : null
        }
      });

      if (error) throw error;

      setFormData({
        ...formData,
        emailSubject: data.subject,
        emailBody: data.body
      });

      toast.success("Email template generated!");
    } catch (error: any) {
      console.error('Email generation error:', error);
      toast.error(error.message || "Failed to generate email template");
    } finally {
      setGenerating(false);
    }
  };

  const insertMergeTag = (tag: string) => {
    const textarea = document.getElementById('emailBody') as HTMLTextAreaElement;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = formData.emailBody;
    const newText = text.substring(0, start) + tag + text.substring(end);

    setFormData({ ...formData, emailBody: newText });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length, start + tag.length);
    }, 0);
  };

  return (
    <div className="space-y-8">
      {/* Template Selection */}
      <div className="space-y-4">
        <div>
          <Label className="text-base font-semibold">Campaign Templates</Label>
          <p className="text-sm text-muted-foreground mt-1">Select a tone of voice template to guide AI generation</p>
        </div>
        
        <div className="space-y-2">
          {EMAIL_TEMPLATES.map((template) => {
            const Icon = template.icon;
            const isSelected = selectedTemplate === template.id;
            
            return (
              <button
                key={template.id}
                type="button"
                onClick={() => setSelectedTemplate(isSelected ? null : template.id)}
                className={cn(
                  "w-full flex items-start gap-3 p-3 rounded-lg border text-left transition-all",
                  "hover:bg-accent/50 hover:border-primary/30",
                  isSelected 
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20" 
                    : "border-border bg-card"
                )}
              >
                <div className={cn(
                  "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
                  isSelected ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                )}>
                  {isSelected ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "font-medium text-sm",
                      isSelected ? "text-primary" : "text-foreground"
                    )}>
                      {template.name}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {template.description} · {template.steps} steps
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Generate/Merge Tags Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Label>Email Template <span className="text-destructive">*</span></Label>
          <p className="text-sm text-muted-foreground mt-1">
            {selectedTemplate 
              ? `Generate email using "${EMAIL_TEMPLATES.find(t => t.id === selectedTemplate)?.name}" style`
              : "Select a template above or write your own email"
            }
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowMergeTags(!showMergeTags)}
            className="border-primary/30"
          >
            <Code className="mr-2 h-4 w-4" />
            Merge Tags
          </Button>
          <Button
            onClick={handleGenerateWithAI}
            disabled={generating}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            {generating ? "Generating..." : "Generate with AI"}
          </Button>
        </div>
      </div>

      {showMergeTags && (
        <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
          <p className="text-sm font-medium mb-3">Available Merge Tags:</p>
          <div className="grid grid-cols-2 gap-2">
            {mergeTags.map((item) => (
              <button
                key={item.tag}
                onClick={() => insertMergeTag(item.tag)}
                className="text-left p-2 rounded hover:bg-primary/20 transition-colors"
              >
                <code className="text-sm text-primary">{item.tag}</code>
                <p className="text-xs text-muted-foreground mt-1">{item.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="emailSubject">Subject Line</Label>
        <Input
          id="emailSubject"
          value={formData.emailSubject}
          onChange={(e) => setFormData({ ...formData, emailSubject: e.target.value })}
          placeholder="e.g., Partnership Opportunity with {{creator_name}}"
          maxLength={200}
        />
        <p className="text-sm text-muted-foreground">{formData.emailSubject.length}/200 characters</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="emailBody">Email Body</Label>
        <Textarea
          id="emailBody"
          value={formData.emailBody}
          onChange={(e) => setFormData({ ...formData, emailBody: e.target.value })}
          placeholder="Hi {{decision_maker}}, I'm {{creator_name}}, a content creator specializing in {{category}}. I'd love to discuss a potential partnership with {{brand_name}}."
          rows={12}
          className="font-mono text-sm"
        />
      </div>
    </div>
  );
};

export default CampaignEmail;