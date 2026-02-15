import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Send, Wand2, Loader2, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { showAICreditError, showRateLimitError } from "@/hooks/useAICreditsError";

interface ReplyComposerProps {
  emailSequenceId: string;
  brandName: string;
  originalSubject?: string;
  onReplySent?: () => void;
  className?: string;
}

type Tone = "professional" | "friendly" | "enthusiastic" | "concise";

const toneLabels: Record<Tone, string> = {
  professional: "Professional",
  friendly: "Friendly",
  enthusiastic: "Enthusiastic",
  concise: "Concise",
};

export function ReplyComposer({ emailSequenceId, brandName, originalSubject, onReplySent, className }: ReplyComposerProps) {
  const [subject, setSubject] = useState(originalSubject ? `Re: ${originalSubject}` : "");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedTone, setSelectedTone] = useState<Tone>("professional");

  const generateDraft = async (tone: Tone) => {
    setGenerating(true);
    setSelectedTone(tone);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ title: "Please log in", variant: "destructive" });
        return;
      }

      const response = await supabase.functions.invoke("generate-reply-draft", {
        body: { emailSequenceId, tone },
      });

      if (response.error) {
        throw new Error(response.error.message || "Failed to generate draft");
      }

      if (response.data?.error) {
        if (response.data.code === "CREDITS_EXHAUSTED" || 
            response.data.error?.toLowerCase().includes('credit') ||
            response.data.error?.toLowerCase().includes('exhausted')) {
          showAICreditError();
          return;
        }
        if (response.data.error?.toLowerCase().includes('rate limit')) {
          showRateLimitError();
          return;
        }
        throw new Error(response.data.error);
      }

      setBody(response.data.draft);
      toast({ title: "Draft generated!", description: `${toneLabels[tone]} tone applied.` });
    } catch (error) {
      console.error("Draft generation error:", error);
      toast({
        title: "Failed to generate draft",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const sendReply = async () => {
    if (!body.trim()) {
      toast({ title: "Please write a message", variant: "destructive" });
      return;
    }

    setSending(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ title: "Please log in", variant: "destructive" });
        return;
      }

      const response = await supabase.functions.invoke("send-thread-reply", {
        body: { emailSequenceId, subject: subject.trim() || undefined, body: body.trim() },
      });

      if (response.error) {
        throw new Error(response.error.message || "Failed to send reply");
      }

      if (response.data?.error) {
        if (response.data.code === "GMAIL_NOT_CONNECTED") {
          toast({
            title: "Gmail Not Connected",
            description: "Please connect your Gmail in Settings to send emails.",
            variant: "destructive",
          });
          return;
        }
        throw new Error(response.data.error);
      }

      toast({ title: "Reply sent!", description: `Email sent to ${brandName}` });
      setBody("");
      onReplySent?.();
    } catch (error) {
      console.error("Send reply error:", error);
      toast({
        title: "Failed to send",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={cn("space-y-3 shrink-0", className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Reply to {brandName}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="outline" 
              size="sm" 
              disabled={generating}
              className="gap-2"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              AI Draft
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(Object.keys(toneLabels) as Tone[]).map((tone) => (
              <DropdownMenuItem 
                key={tone} 
                onClick={() => generateDraft(tone)}
                className="cursor-pointer"
              >
                {toneLabels[tone]}
                {tone === selectedTone && generating && (
                  <Loader2 className="h-3 w-3 ml-2 animate-spin" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Input
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Subject line..."
        disabled={sending || generating}
        className="text-sm"
      />

      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write your reply..."
        className="min-h-[100px] resize-none"
        disabled={sending || generating}
      />

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {body.length > 0 && `${body.length} characters`}
        </span>
        <Button
          onClick={sendReply}
          disabled={sending || !body.trim()}
          className="gap-2"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Send Reply
        </Button>
      </div>
    </div>
  );
}
