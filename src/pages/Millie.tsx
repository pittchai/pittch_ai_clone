import { useState, useEffect, useCallback, useRef } from 'react';
import { showAICreditError, showRateLimitError } from '@/hooks/useAICreditsError';
import { X, FileText, MessageSquare, Video, Target, GitCompare, Handshake, Menu, ChevronDown } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import DashboardLayout from '@/components/DashboardLayout';
import { MillieChat } from '@/components/millie/MillieChat';
import { MilliePresetButtons } from '@/components/millie/MilliePresetButtons';
import { MillieProfileCard } from '@/components/millie/MillieProfileCard';
import { MillieContractResult } from '@/components/millie/MillieContractResult';
import { MilliePdfUploader } from '@/components/millie/MilliePdfUploader';
import { MillieConversationList } from '@/components/millie/MillieConversationList';
import { ContentAnalyzer } from '@/components/millie/ContentAnalyzer';
import { ContentStrategy } from '@/components/millie/ContentStrategy';
import { ContentToBriefMatcher } from '@/components/millie/ContentToBriefMatcher';
import { NegotiationCoach } from '@/components/millie/NegotiationCoach';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import millieAvatar from '@/assets/millie-avatar.png';
import { markChecklistComplete } from '@/components/onboarding/OnboardingChecklist';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

// Using a simpler interface that works with the component
interface MillieProfile {
  id?: string;
  user_id: string;
  niche?: string;
  specialties?: string[];
  rate_floor?: number;
  rate_ceiling?: number;
  strengths?: string[];
  brands_worked_with?: string[];
  target_industries?: string[];
  communication_tone?: string;
  accepts_gifted_deals?: boolean;
  follower_count?: number;
  // JSONB fields - any for flexibility
  profile_data?: any;
  preferences?: any;
  pricing_profile?: any;
  negotiation_profile?: any;
  usage_rights_position?: any;
  brand_history?: any;
  contract_risk_profile?: any;
  content_profile?: any;
  goals?: any;
  system_meta?: any;
}

interface Conversation {
  id: string;
  user_id: string;
  topic: string | null;
  messages: Array<{ role: string; content: string; timestamp?: string }>;
  created_at: string;
  updated_at: string;
}

interface ContractAnalysis {
  summary: {
    deliverables: string;
    payment_terms: string;
    usage_rights: string;
    ad_rights: string;
    ownership: string;
    exclusivity: string;
    revisions: string;
    deadlines: string;
    termination_terms: string;
  };
  red_flags: Array<{
    issue: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    explanation: string;
    recommended_action: string;
  }>;
  clauses_interpreted: {
    licensing_terms: string;
    usage_duration: string;
    geographic_scope: string;
    whitelisting: string;
    payment_amount_and_method: string;
    invoicing_and_late_fees: string;
    exclusivity_scope: string;
    non_compete_scope: string;
    confidentiality_requirements: string;
    indemnification: string;
    warranties_and_liability: string;
  };
  risk_score: number;
  negotiation_recommendations: {
    must_change: string[];
    should_change: string[];
    nice_to_change: string[];
    suggested_counter_language: string[];
    suggested_rate_increase: string;
  };
  final_verdict: 'safe' | 'needs revision' | 'unsafe';
  explanation: string;
}

export default function Millie() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [profile, setProfile] = useState<MillieProfile | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [initialPrompt, setInitialPrompt] = useState('');
  const [activeTab, setActiveTab] = useState('chat');
  const [contractText, setContractText] = useState('');
  const [contractAnalysis, setContractAnalysis] = useState<ContractAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Conversation state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  
  // Collapsible sidebar sections (collapsed by default)
  const [quickPromptsOpen, setQuickPromptsOpen] = useState(false);
  const [conversationsOpen, setConversationsOpen] = useState(false);

  // Load profile, user name, and conversations on mount
  useEffect(() => {
    const loadData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      setUserId(user.id);

      // Load user profile for name
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle();

      if (userProfile?.full_name) {
        // Get first name only
        const firstName = userProfile.full_name.split(' ')[0];
        setUserName(firstName);
      }

      // Load Millie profile
      const { data: profileData } = await supabase
        .from('millie_profiles' as any)
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileData) {
        setProfile(profileData as unknown as MillieProfile);
      } else {
        setProfile({ user_id: user.id });
      }

      // Load conversations
      const { data: convData } = await supabase
        .from('millie_conversations' as any)
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (convData) {
        setConversations(convData as unknown as Conversation[]);
      }
    };

    loadData();
  }, []);

  // Save conversation to database
  const saveConversation = useCallback(async (msgs: Message[], topic?: string) => {
    if (!userId || msgs.length === 0) return null;

    const messagesData = msgs.map(m => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp?.toISOString(),
    }));

    // Determine topic from first user message if not provided
    const conversationTopic = topic || msgs.find(m => m.role === 'user')?.content.slice(0, 100) || null;

    if (activeConversationId) {
      // Update existing conversation
      const { error } = await supabase
        .from('millie_conversations' as any)
        .update({
          messages: messagesData,
          topic: conversationTopic,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeConversationId);

      if (error) {
        console.error('Error updating conversation:', error);
        return activeConversationId;
      }

      // Update local state
      setConversations(prev =>
        prev.map(c =>
          c.id === activeConversationId
            ? { ...c, messages: messagesData, topic: conversationTopic, updated_at: new Date().toISOString() }
            : c
        ).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      );

      return activeConversationId;
    } else {
      // Create new conversation
      const { data, error } = await supabase
        .from('millie_conversations' as any)
        .insert({
          user_id: userId,
          messages: messagesData,
          topic: conversationTopic,
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating conversation:', error);
        return null;
      }

      const newConv = data as unknown as Conversation;
      setActiveConversationId(newConv.id);
      setConversations(prev => [newConv, ...prev]);
      return newConv.id;
    }
  }, [userId, activeConversationId]);

  // Track if we've marked the AI tool checklist
  const hasMarkedAIChecklist = useRef(false);

  const sendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content, timestamp: new Date() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsLoading(true);
    setInitialPrompt(''); // Clear initial prompt after sending
    
    // Mark AI tool checklist on first message send
    if (!hasMarkedAIChecklist.current) {
      hasMarkedAIChecklist.current = true;
      markChecklistComplete('try_ai_tool');
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to use Millie');
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          creatorProfile: profile,
          userName: userName,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // Check for AI credit errors
        if (response.status === 402) {
          showAICreditError();
          setMessages(prev => prev.slice(0, -1)); // Remove the pending user message
          return;
        }
        if (response.status === 429) {
          showRateLimitError();
          setMessages(prev => prev.slice(0, -1));
          return;
        }
        throw new Error(errorData.error || 'Failed to get response');
      }

      // Handle streaming response with proper line buffering
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';
      let textBuffer = '';

      if (reader) {
        const assistantMessage: Message = { role: 'assistant', content: '', timestamp: new Date() };
        setMessages(prev => [...prev, assistantMessage]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          textBuffer += decoder.decode(value, { stream: true });

          // Process complete lines only
          let newlineIndex: number;
          while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
            let line = textBuffer.slice(0, newlineIndex);
            textBuffer = textBuffer.slice(newlineIndex + 1);

            // Handle CRLF
            if (line.endsWith('\r')) line = line.slice(0, -1);
            
            // Skip SSE comments and empty lines
            if (line.startsWith(':') || line.trim() === '') continue;
            if (!line.startsWith('data: ')) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') continue;

            try {
              const parsed = JSON.parse(jsonStr);
              const deltaContent = parsed.choices?.[0]?.delta?.content;
              if (deltaContent) {
                assistantContent += deltaContent;
                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    role: 'assistant',
                    content: assistantContent,
                    timestamp: new Date(),
                  };
                  return updated;
                });
              }
            } catch {
              // If JSON parse fails, put line back in buffer and wait for more data
              textBuffer = line + '\n' + textBuffer;
              break;
            }
          }
        }

        // Flush any remaining buffered content
        if (textBuffer.trim()) {
          for (const raw of textBuffer.split('\n')) {
            if (!raw || raw.startsWith(':') || raw.trim() === '') continue;
            if (!raw.startsWith('data: ')) continue;
            const jsonStr = raw.slice(6).trim();
            if (jsonStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(jsonStr);
              const deltaContent = parsed.choices?.[0]?.delta?.content;
              if (deltaContent) {
                assistantContent += deltaContent;
              }
            } catch { /* ignore final partial lines */ }
          }
        }

        // Save conversation after response is complete
        const finalMessages = [...newMessages, { role: 'assistant' as const, content: assistantContent, timestamp: new Date() }];
        setMessages(finalMessages);
        await saveConversation(finalMessages);
      }
    } catch (error) {
      console.error('Millie error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to get response');
      setMessages(prev => prev.filter(m => m.content !== ''));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectConversation = (id: string) => {
    const conv = conversations.find(c => c.id === id);
    if (conv) {
      setActiveConversationId(id);
      setMessages(
        conv.messages.map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: m.timestamp ? new Date(m.timestamp) : undefined,
        }))
      );
      setSidebarOpen(false);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
    setInitialPrompt('');
    setSidebarOpen(false);
  };

  const handleDeleteConversation = async (id: string) => {
    const { error } = await supabase
      .from('millie_conversations' as any)
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Failed to delete conversation');
      return;
    }

    setConversations(prev => prev.filter(c => c.id !== id));
    
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
    
    toast.success('Conversation deleted');
  };

  const handlePresetClick = (prompt: string, topic: string) => {
    setActiveTab('chat');
    handleNewConversation();
    setInitialPrompt(prompt);
  };

  const handleContractAnalysis = async (text?: string) => {
    const textToAnalyze = text || contractText;
    if (!textToAnalyze.trim()) {
      toast.error('Please enter or upload contract text');
      return;
    }

    setIsAnalyzing(true);
    setContractAnalysis(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error('Please sign in to analyze contracts');
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/millie-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          mode: 'contract_analysis',
          contractText: textToAnalyze,
          creatorProfile: profile,
          userName: userName,
        }),
      });

      if (!response.ok) {
        if (response.status === 402) {
          showAICreditError();
          return;
        }
        if (response.status === 429) {
          showRateLimitError();
          return;
        }
        const error = await response.json();
        throw new Error(error.error || 'Failed to analyze contract');
      }

      const data = await response.json();
      setContractAnalysis(data.analysis);
    } catch (error) {
      console.error('Contract analysis error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to analyze contract');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePdfTextExtracted = (text: string) => {
    setContractText(text);
    handleContractAnalysis(text);
  };

  return (
    <DashboardLayout>
      <div className="h-[calc(100dvh-9rem)] md:h-[calc(100dvh-2rem)] flex min-w-0 overflow-x-hidden max-w-full">
        {/* Mobile/tablet sidebar toggle - Orange menu icon */}
        <Button
          variant="outline"
          size="icon"
          className="fixed top-[4.5rem] left-2 z-50 lg:hidden bg-background/80 backdrop-blur-sm border border-orange-300 shadow-md h-10 w-10"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          {sidebarOpen ? (
            <X className="h-5 w-5 text-orange-500" />
          ) : (
            <Menu className="h-5 w-5 text-orange-500" />
          )}
        </Button>

        {/* Sidebar - Only visible on lg+ screens, slide on smaller */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 w-72 bg-background border-r border-border transform transition-transform duration-300 ease-in-out pt-20 lg:pt-0',
            'lg:relative lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="h-full flex flex-col p-4 overflow-y-auto">
            {/* Millie Header */}
            <div className="mb-6">
              <div className="flex items-center gap-3 mb-2">
                <img 
                  src={millieAvatar} 
                  alt="Millie" 
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-primary/20 flex-shrink-0"
                />
                <div>
                  <h2 className="font-bold text-lg">Millie</h2>
                  <p className="text-xs text-muted-foreground">Your UGC Content Strategist</p>
                </div>
              </div>
            </div>

            {/* Navigation Menu */}
            <div className="mb-4">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
                Tools
              </h3>
              <nav className="space-y-1">
                {[
                  { id: 'chat', icon: MessageSquare, label: 'Chat With Millie' },
                  { id: 'content-analyzer', icon: Video, label: 'Content Analyzer' },
                  { id: 'content-strategy', icon: Target, label: 'Content Strategy' },
                  { id: 'brief-match', icon: GitCompare, label: 'Brief Match' },
                  { id: 'negotiation-coach', icon: Handshake, label: 'Negotiation Coach' },
                  { id: 'contract', icon: FileText, label: 'Contract Analysis' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-3 min-h-[44px] rounded-lg text-sm font-medium transition-colors text-left touch-manipulation',
                      activeTab === item.id
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    <span className="flex-1">{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>

            {/* Quick Prompts Section - Collapsible */}
            <Collapsible open={quickPromptsOpen} onOpenChange={setQuickPromptsOpen} className="mb-4">
              <CollapsibleTrigger className="flex items-center justify-between w-full py-2 hover:bg-muted/50 rounded-md px-2 -mx-2">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Quick Prompts
                </h3>
                <ChevronDown className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform duration-200",
                  quickPromptsOpen && "rotate-180"
                )} />
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-3">
                <MilliePresetButtons 
                  onPresetClick={(prompt, topic) => {
                    handlePresetClick(prompt, topic);
                    setSidebarOpen(false);
                  }}
                  variant="sidebar"
                />
              </CollapsibleContent>
            </Collapsible>

            {/* Conversation History - Collapsible */}
            <Collapsible open={conversationsOpen} onOpenChange={setConversationsOpen} className="mb-6">
              <CollapsibleTrigger className="flex items-center justify-between w-full py-2 hover:bg-muted/50 rounded-md px-2 -mx-2">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Conversations
                </h3>
                <ChevronDown className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform duration-200",
                  conversationsOpen && "rotate-180"
                )} />
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-3">
                <MillieConversationList
                  conversations={conversations}
                  activeConversationId={activeConversationId}
                  onSelectConversation={handleSelectConversation}
                  onNewConversation={handleNewConversation}
                  onDeleteConversation={handleDeleteConversation}
                />
              </CollapsibleContent>
            </Collapsible>

            {/* Profile Card */}
            <div className="mt-auto pt-4 border-t border-border">
              <MillieProfileCard
                profile={profile}
                onProfileUpdate={setProfile}
              />
            </div>
          </div>
        </aside>

        {/* Overlay for mobile/tablet with backdrop blur */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden animate-in fade-in duration-200"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
            <TabsContent value="chat" className="flex-1 m-0 overflow-hidden">
              <MillieChat
                messages={messages}
                onSendMessage={sendMessage}
                isLoading={isLoading}
                initialPrompt={initialPrompt}
                userName={userName || undefined}
                onPresetClick={handlePresetClick}
                onTabChange={setActiveTab}
              />
            </TabsContent>

            <TabsContent value="content-analyzer" className="flex-1 m-0 overflow-auto p-4">
              <ContentAnalyzer 
                creatorProfile={profile}
                userName={userName}
              />
            </TabsContent>

            <TabsContent value="content-strategy" className="flex-1 m-0 overflow-auto p-4">
              <ContentStrategy 
                creatorProfile={profile}
                userName={userName}
              />
            </TabsContent>

            <TabsContent value="brief-match" className="flex-1 m-0 overflow-auto p-4">
              <ContentToBriefMatcher 
                creatorProfile={profile}
                userName={userName}
              />
            </TabsContent>

            <TabsContent value="contract" className="flex-1 m-0 overflow-auto p-4">
              <div className="max-w-4xl mx-auto space-y-6">
                <div>
                  <h2 className="text-xl font-semibold mb-2">Contract Analysis</h2>
                  <p className="text-muted-foreground text-sm">
                    Upload a contract PDF or paste the text below. Millie will analyze it for red flags,
                    usage rights issues, and provide negotiation scripts.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <MilliePdfUploader
                    onTextExtracted={handlePdfTextExtracted}
                    isLoading={isAnalyzing}
                  />
                  
                  <div className="lg:col-span-1">
                    <p className="text-sm text-muted-foreground mb-2">Or paste contract text:</p>
                  </div>
                </div>

                <Textarea
                  value={contractText}
                  onChange={(e) => setContractText(e.target.value)}
                  placeholder="Paste contract text here... (OCR, PDF text, or copied text)"
                  className="min-h-[200px] font-mono text-sm"
                />

                <Button
                  onClick={() => handleContractAnalysis()}
                  disabled={!contractText.trim() || isAnalyzing}
                  className="w-full"
                >
                  {isAnalyzing ? 'Analyzing...' : 'Analyze Contract'}
                </Button>

                {contractAnalysis && (
              <MillieContractResult analysis={contractAnalysis} />
                )}
              </div>
            </TabsContent>

            <TabsContent value="negotiation-coach" className="flex-1 m-0 overflow-auto p-4">
              <NegotiationCoach 
                creatorProfile={profile}
                userName={userName}
              />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </DashboardLayout>
  );
}
