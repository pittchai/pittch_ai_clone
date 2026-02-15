import { useState, useRef, useEffect } from 'react';
import { Send, Copy, Check, Loader2, Video, Target, GitCompare, Handshake, FileText, AlertTriangle, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import millieAvatar from '@/assets/millie-avatar.png';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

interface MillieChatProps {
  messages: Message[];
  onSendMessage: (message: string) => Promise<void>;
  isLoading: boolean;
  initialPrompt?: string;
  userName?: string;
  onPresetClick?: (prompt: string, topic: string) => void;
  onTabChange?: (tab: string) => void;
}

// Main tool cards for the empty chat state
const toolCards = [
  {
    id: 'content-analyzer',
    icon: Video,
    label: 'Content Analyzer',
    description: 'Analyze your content for improvements',
  },
  {
    id: 'content-strategy',
    icon: Target,
    label: 'Content Strategy',
    description: 'Plan your content approach',
  },
  {
    id: 'brief-match',
    icon: GitCompare,
    label: 'Brief Match',
    description: 'Match content to brand briefs',
  },
  {
    id: 'negotiation-coach',
    icon: Handshake,
    label: 'Negotiation Coach',
    description: 'Get help with deal negotiations',
  },
];

export function MillieChat({ messages, onSendMessage, isLoading, initialPrompt, userName, onPresetClick, onTabChange }: MillieChatProps) {
  const [input, setInput] = useState(initialPrompt || '');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }
  }, [messages]);

  useEffect(() => {
    if (initialPrompt) {
      setInput(initialPrompt);
      textareaRef.current?.focus();
    }
  }, [initialPrompt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    
    const message = input.trim();
    setInput('');
    await onSendMessage(message);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const greeting = userName ? `Hi, ${userName}! 👋` : 'Hi there! 👋';

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
        <div className="space-y-4 max-w-4xl mx-auto w-full">
          {messages.length === 0 && (
            <div className="text-center py-8 md:py-12 px-4">
              <img 
                src={millieAvatar} 
                alt="Millie" 
                className="w-16 h-16 md:w-20 md:h-20 mx-auto mb-4 rounded-full object-cover ring-4 ring-primary/20"
              />
              <h3 className="text-lg md:text-xl font-semibold text-foreground mb-2">{greeting}</h3>
              <h4 className="text-base md:text-lg font-medium text-foreground mb-3">I'm Millie, your UGC business partner!</h4>
              <p className="text-sm md:text-base text-muted-foreground mx-auto mb-6 md:mb-8 leading-relaxed max-w-xl 2xl:max-w-2xl">
                I'm here to help you negotiate better deals, understand contracts, and make sure you get paid what you're worth.
              </p>
              
              {/* Main Tool Cards - Prominent on mobile */}
              {onTabChange && (
                <div className="max-w-2xl mx-auto px-2 mb-6">
                  <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                    Millie Tools
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {toolCards.map((tool) => (
                      <button
                        key={tool.id}
                        onClick={() => onTabChange(tool.id)}
                        className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-border bg-card hover:bg-muted/50 hover:border-primary/30 transition-all group"
                      >
                        <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                          <tool.icon className="h-4 w-4 md:h-5 md:w-5 text-primary" />
                        </div>
                        <span className="text-[11px] md:text-xs font-medium text-foreground">{tool.label}</span>
                        <span className="text-[9px] md:text-[10px] text-muted-foreground leading-tight hidden sm:block">{tool.description}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              <p className="text-xs text-muted-foreground mt-4">
                Ask me anything about rates, contracts, or negotiation below 👇
              </p>
            </div>
          )}
          
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                'flex gap-3',
                message.role === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
            {message.role === 'assistant' && (
                <img 
                  src={millieAvatar} 
                  alt="Millie" 
                  className="w-8 h-8 rounded-full object-cover flex-shrink-0 ring-2 ring-primary/20"
                />
              )}
              
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-4 py-3 relative group',
                  message.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card border border-border'
                )}
              >
                <div className="whitespace-pre-wrap text-sm">
                  {message.content}
                </div>
                
                {message.role === 'assistant' && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute -right-10 top-1 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                    onClick={() => copyToClipboard(message.content, index)}
                  >
                    {copiedIndex === index ? (
                      <Check className="h-4 w-4 text-primary" />
                    ) : (
                      <Copy className="h-4 w-4 text-primary" />
                    )}
                  </Button>
                )}
              </div>
              
              {message.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-muted-foreground">You</span>
                </div>
              )}
            </div>
          ))}
          
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <img 
                src={millieAvatar} 
                alt="Millie" 
                className="w-8 h-8 rounded-full object-cover flex-shrink-0 ring-2 ring-primary/20"
              />
              <div className="bg-card border border-border rounded-2xl px-4 py-3">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            </div>
          )}
        </div>
      </div>
      
      <form onSubmit={handleSubmit} className="p-4 border-t border-border bg-background">
        <div className="max-w-3xl mx-auto flex gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask Millie anything about rates, contracts, negotiation..."
            className="min-h-[52px] max-h-32 resize-none"
            disabled={isLoading}
          />
          <Button 
            type="submit" 
            size="icon" 
            className="h-[52px] w-[52px]"
            disabled={!input.trim() || isLoading}
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </form>
      
      {/* Quick Prompts - Mobile only */}
      {onPresetClick && (
        <div className="pb-3 px-4 md:hidden bg-background">
          <div className="max-w-3xl mx-auto">
            <p className="text-[10px] text-muted-foreground mb-1.5 font-medium">Quick Prompts</p>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => onPresetClick("Review my script. Be direct - tell me what works, what's weak, and exactly how to fix it for better conversions.", "script_review")}
                disabled={isLoading}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors",
                  isLoading 
                    ? "bg-muted border border-border text-muted-foreground cursor-not-allowed opacity-50" 
                    : "bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100"
                )}
              >
                <FileText className="h-3 w-3" />
                Script
              </button>
              <button
                onClick={() => onPresetClick("My CTA is weak. Give me 6 strong CTA options that will actually drive action for this type of content.", "cta")}
                disabled={isLoading}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors",
                  isLoading 
                    ? "bg-muted border border-border text-muted-foreground cursor-not-allowed opacity-50" 
                    : "bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100"
                )}
              >
                <Target className="h-3 w-3" />
                CTA
              </button>
              <button
                onClick={() => onPresetClick("I have a contract to review. What are the most dangerous clauses I should look for and how do I protect myself?", "contract")}
                disabled={isLoading}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors",
                  isLoading 
                    ? "bg-muted border border-border text-muted-foreground cursor-not-allowed opacity-50" 
                    : "bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100"
                )}
              >
                <AlertTriangle className="h-3 w-3" />
                Contract
              </button>
              <button
                onClick={() => onPresetClick("A brand sent me feedback or revision requests. Help me respond professionally while protecting my interests.", "brand_response")}
                disabled={isLoading}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors",
                  isLoading 
                    ? "bg-muted border border-border text-muted-foreground cursor-not-allowed opacity-50" 
                    : "bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100"
                )}
              >
                <MessageSquare className="h-3 w-3" />
                Brand
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
