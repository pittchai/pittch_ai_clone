import { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  Bot, Send, X, Minimize2, Maximize2, Copy, Trash2, 
  Users, AlertCircle, BarChart3, Search, PenSquare, Check, XCircle, Expand, Undo2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Message {
  role: "user" | "assistant";
  content: string;
  type?: string;
  results?: any[] | null;
  sql?: string;
  action_suggestion?: string;
  error?: string;
}

interface LeadPoolChatProps {
  onDeleteLeads?: (ids: string[]) => void;
  onRefresh?: () => void;
}

interface DeleteConfirmation {
  type: "single" | "bulk" | "duplicates";
  lead?: { id: string; name: string };
  results?: any[];
  count?: number;
}

interface PendingDeletion {
  id: string;
  leads: any[];
  timeoutId: NodeJS.Timeout;
  type: "single" | "bulk" | "duplicates";
}

const quickActions = [
  { label: "Special Chars", icon: AlertCircle, query: "Find companies with special characters like ? or weird symbols in their names" },
  { label: "Find Duplicates", icon: Users, query: "Find all duplicate companies in the database" },
  { label: "Missing Emails", icon: AlertCircle, query: "Show leads without email addresses" },
  { label: "Category Stats", icon: BarChart3, query: "How many leads are in each category?" },
  { label: "Recent Leads", icon: Search, query: "Show me the latest 50 leads" },
];

export default function LeadPoolChat({ onDeleteLeads, onRefresh }: LeadPoolChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [editingLead, setEditingLead] = useState<{ id: string; name: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState<DeleteConfirmation | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingDeletions, setPendingDeletions] = useState<Map<string, PendingDeletion>>(new Map());
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cleanup pending deletions on unmount
  useEffect(() => {
    return () => {
      pendingDeletions.forEach(pending => {
        clearTimeout(pending.timeoutId);
      });
    };
  }, []);

  const executeDelete = useCallback(async (deletionId: string, leads: any[], type: string) => {
    const ids = leads.map(l => l.id);
    try {
      const { error } = await supabase
        .from("lead_pool")
        .delete()
        .in("id", ids);

      if (error) throw error;
      
      // Remove from pending
      setPendingDeletions(prev => {
        const next = new Map(prev);
        next.delete(deletionId);
        return next;
      });
      
      onRefresh?.();
    } catch (error: any) {
      console.error("Failed to delete leads:", error);
      toast.error("Failed to delete leads permanently");
    }
  }, [onRefresh]);

  const undoDelete = useCallback((deletionId: string) => {
    const pending = pendingDeletions.get(deletionId);
    if (!pending) return;

    // Clear the timeout
    clearTimeout(pending.timeoutId);

    // Remove from pending
    setPendingDeletions(prev => {
      const next = new Map(prev);
      next.delete(deletionId);
      return next;
    });

    // Restore leads in UI
    const restoredIds = new Set(pending.leads.map(l => l.id));
    setMessages(prev => prev.map(msg => {
      if (msg.results) {
        // Add back the deleted leads
        const existingIds = new Set(msg.results.map((r: any) => r.id));
        const leadsToRestore = pending.leads.filter(l => !existingIds.has(l.id));
        if (leadsToRestore.length > 0) {
          return { ...msg, results: [...msg.results, ...leadsToRestore] };
        }
      }
      return msg;
    }));

    toast.success(`Restored ${pending.leads.length} lead${pending.leads.length > 1 ? 's' : ''}`);
  }, [pendingDeletions]);

  const scheduleDelete = useCallback((leads: any[], type: "single" | "bulk" | "duplicates") => {
    const deletionId = crypto.randomUUID();
    const leadCount = leads.length;
    const leadName = leadCount === 1 ? leads[0].name : `${leadCount} leads`;

    // Remove from UI immediately
    const idsToRemove = new Set(leads.map(l => l.id));
    setMessages(prev => prev.map(msg => {
      if (msg.results) {
        return {
          ...msg,
          results: msg.results.filter((r: any) => !idsToRemove.has(r.id))
        };
      }
      return msg;
    }));

    // Schedule actual deletion after 5 seconds
    const timeoutId = setTimeout(() => {
      executeDelete(deletionId, leads, type);
    }, 5000);

    // Store pending deletion
    setPendingDeletions(prev => {
      const next = new Map(prev);
      next.set(deletionId, { id: deletionId, leads, timeoutId, type });
      return next;
    });

    // Show toast with undo button
    toast.success(
      <div className="flex items-center justify-between gap-3 w-full">
        <span>Deleted {leadName}</span>
        <Button
          size="sm"
          variant="outline"
          className="h-7 gap-1 shrink-0"
          onClick={() => {
            undoDelete(deletionId);
            toast.dismiss();
          }}
        >
          <Undo2 className="h-3 w-3" />
          Undo
        </Button>
      </div>,
      {
        duration: 5000,
        id: deletionId,
      }
    );
  }, [executeDelete, undoDelete]);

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
    if (isOpen && !isMinimized && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isMinimized]);

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: messageText };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke("leadpool-ai", {
        body: { message: messageText },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (response.error) throw response.error;

      const assistantMessage: Message = {
        role: "assistant",
        content: response.data.message || "Query completed.",
        type: response.data.type,
        results: response.data.results,
        sql: response.data.sql,
        action_suggestion: response.data.action_suggestion,
        error: response.data.error,
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error: any) {
      console.error("Chat error:", error);
      const errorMessage: Message = {
        role: "assistant",
        content: error.message || "Sorry, something went wrong. Please try again.",
        error: error.message,
      };
      setMessages(prev => [...prev, errorMessage]);
      toast.error("Failed to process query");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const copyResults = (results: any[]) => {
    const text = JSON.stringify(results, null, 2);
    navigator.clipboard.writeText(text);
    toast.success("Results copied to clipboard");
  };

  const handleDeleteDuplicates = (results: any[]) => {
    if (!results || !onDeleteLeads) return;
    
    // Get all duplicate IDs except the first one in each group
    const idsToDelete: string[] = [];
    results.forEach((group: any) => {
      if (group.ids && group.ids.length > 1) {
        // Keep the first, delete the rest
        idsToDelete.push(...group.ids.slice(1));
      }
    });

    if (idsToDelete.length > 0) {
      setDeleteConfirmation({ 
        type: "duplicates", 
        results, 
        count: idsToDelete.length 
      });
    }
  };

  const confirmDeleteDuplicates = async () => {
    if (!deleteConfirmation?.results) return;
    
    // Fetch full lead data for duplicates to enable undo
    const idsToDelete: string[] = [];
    deleteConfirmation.results.forEach((group: any) => {
      if (group.ids && group.ids.length > 1) {
        idsToDelete.push(...group.ids.slice(1));
      }
    });

    if (idsToDelete.length === 0) {
      setDeleteConfirmation(null);
      return;
    }

    setIsDeleting(true);
    try {
      // Fetch the leads we're about to delete
      const { data: leadsToDelete, error: fetchError } = await supabase
        .from("lead_pool")
        .select("*")
        .in("id", idsToDelete);

      if (fetchError) throw fetchError;

      if (leadsToDelete && leadsToDelete.length > 0) {
        scheduleDelete(leadsToDelete, "duplicates");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete duplicates");
    } finally {
      setIsDeleting(false);
      setDeleteConfirmation(null);
    }
  };

  const handleDeleteLead = (lead: { id: string; name: string }) => {
    setDeleteConfirmation({ type: "single", lead });
  };

  const confirmDeleteLead = async () => {
    if (!deleteConfirmation?.lead) return;
    
    setIsDeleting(true);
    try {
      // Fetch full lead data first for undo capability
      const { data: leadData, error: fetchError } = await supabase
        .from("lead_pool")
        .select("*")
        .eq("id", deleteConfirmation.lead.id)
        .single();

      if (fetchError) throw fetchError;

      if (leadData) {
        scheduleDelete([leadData], "single");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete lead");
    } finally {
      setIsDeleting(false);
      setDeleteConfirmation(null);
    }
  };

  const handleBulkDelete = (results: any[]) => {
    if (!results || results.length === 0) return;
    
    const ids = results.map((r: any) => r.id).filter(Boolean);
    if (ids.length === 0) return;

    setDeleteConfirmation({ type: "bulk", results, count: ids.length });
  };

  const confirmBulkDelete = async () => {
    if (!deleteConfirmation?.results) return;
    
    const ids = deleteConfirmation.results.map((r: any) => r.id).filter(Boolean);
    if (ids.length === 0) return;

    setIsDeleting(true);
    try {
      // Fetch full lead data for undo capability
      const { data: leadsToDelete, error: fetchError } = await supabase
        .from("lead_pool")
        .select("*")
        .in("id", ids);

      if (fetchError) throw fetchError;

      if (leadsToDelete && leadsToDelete.length > 0) {
        scheduleDelete(leadsToDelete, "bulk");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to delete leads");
    } finally {
      setIsDeleting(false);
      setDeleteConfirmation(null);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirmation) return;
    
    switch (deleteConfirmation.type) {
      case "single":
        confirmDeleteLead();
        break;
      case "bulk":
        confirmBulkDelete();
        break;
      case "duplicates":
        confirmDeleteDuplicates();
        break;
    }
  };

  const getDeleteDialogContent = () => {
    if (!deleteConfirmation) return { title: "", description: "" };

    switch (deleteConfirmation.type) {
      case "single":
        return {
          title: "Delete Lead",
          description: `Are you sure you want to delete "${deleteConfirmation.lead?.name}"? You'll have 5 seconds to undo.`,
        };
      case "bulk":
        return {
          title: "Delete All Results",
          description: `Are you sure you want to delete all ${deleteConfirmation.count} leads from these results? You'll have 5 seconds to undo.`,
        };
      case "duplicates":
        return {
          title: "Clean Up Duplicates",
          description: `This will delete ${deleteConfirmation.count} duplicate leads while keeping one copy of each. You'll have 5 seconds to undo.`,
        };
      default:
        return { title: "", description: "" };
    }
  };

  const handleEditLead = (lead: { id: string; name: string }) => {
    setEditingLead(lead);
    setEditName(lead.name);
  };

  const handleSaveEdit = async () => {
    if (!editingLead || !editName.trim()) return;

    try {
      const { error } = await supabase
        .from("lead_pool")
        .update({ name: editName.trim() })
        .eq("id", editingLead.id);

      if (error) throw error;

      toast.success(`Updated "${editingLead.name}" → "${editName.trim()}"`);
      
      // Update the results in messages
      setMessages(prev => prev.map(msg => {
        if (msg.results) {
          return {
            ...msg,
            results: msg.results.map((r: any) => 
              r.id === editingLead.id ? { ...r, name: editName.trim() } : r
            )
          };
        }
        return msg;
      }));

      setEditingLead(null);
      setEditName("");
      onRefresh?.();
    } catch (error: any) {
      toast.error(error.message || "Failed to update lead");
    }
  };

  const handleCancelEdit = () => {
    setEditingLead(null);
    setEditName("");
  };

  const renderResults = (message: Message) => {
    if (!message.results || message.results.length === 0) {
      return <p className="text-muted-foreground text-sm italic">No results found.</p>;
    }

    const results = message.results;
    const isDuplicates = message.type === "duplicates";
    const isAnalytics = message.type === "analytics";
    const isSpecialChars = message.type === "special_characters";
    const canBulkDelete = isSpecialChars || message.type === "search" || message.type === "missing_data" || message.type === "general";

    if (isDuplicates) {
      return (
        <div className="space-y-2 mt-2">
          <div className="flex items-center justify-between">
            <Badge variant="secondary">{results.length} duplicate groups found</Badge>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => copyResults(results)}>
                <Copy className="h-3 w-3" />
              </Button>
              {onDeleteLeads && (
                <Button 
                  size="sm" 
                  variant="destructive" 
                  onClick={() => handleDeleteDuplicates(results)}
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Clean Up
                </Button>
              )}
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1 text-sm">
            {results.slice(0, 20).map((group: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                <span className="font-medium truncate flex-1">{group.name}</span>
                <Badge variant="outline">{group.count} entries</Badge>
              </div>
            ))}
            {results.length > 20 && (
              <p className="text-muted-foreground text-xs text-center">
                And {results.length - 20} more...
              </p>
            )}
          </div>
        </div>
      );
    }

    if (isAnalytics) {
      return (
        <div className="space-y-2 mt-2">
          <Button size="sm" variant="ghost" onClick={() => copyResults(results)}>
            <Copy className="h-3 w-3 mr-1" /> Copy
          </Button>
          <div className="max-h-48 overflow-y-auto space-y-1 text-sm">
            {results.map((row: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                <span className="truncate flex-1">{row.category || row.region || "Unknown"}</span>
                <Badge>{row.count}</Badge>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Editable list view for special characters or general results
    if (canBulkDelete) {
      return (
        <div className="space-y-2 mt-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <Badge variant="secondary">{results.length} results</Badge>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => copyResults(results)}>
                <Copy className="h-3 w-3" />
              </Button>
              <Button 
                size="sm" 
                variant="destructive"
                onClick={() => handleBulkDelete(results)}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete All
              </Button>
            </div>
          </div>
          <div className={cn("overflow-y-auto space-y-1 text-sm", isExpanded ? "max-h-[60vh]" : "max-h-64")}>
            {results.slice(0, isExpanded ? 200 : 50).map((row: any, i: number) => (
              <div key={row.id || i} className="flex items-center gap-2 p-2 bg-muted/50 rounded group">
                {editingLead?.id === row.id ? (
                  <>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => {
                        e.stopPropagation();
                        setEditName(e.target.value);
                      }}
                      className="h-7 text-xs flex-1 px-2 py-1 border rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                      autoFocus
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") handleSaveEdit();
                        if (e.key === "Escape") handleCancelEdit();
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={handleSaveEdit}>
                      <Check className="h-3 w-3 text-green-600" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={handleCancelEdit}>
                      <XCircle className="h-3 w-3 text-destructive" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="font-medium truncate flex-1" title={row.name}>
                      {row.name}
                    </span>
                    <span className="text-muted-foreground text-xs truncate max-w-20">
                      {row.category}
                    </span>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleEditLead({ id: row.id, name: row.name })}
                    >
                      <PenSquare className="h-3 w-3" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                      onClick={() => handleDeleteLead({ id: row.id, name: row.name })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {results.length > (isExpanded ? 200 : 50) && (
              <p className="text-muted-foreground text-xs text-center p-2">
                Showing {isExpanded ? 200 : 50} of {results.length} results
              </p>
            )}
          </div>
        </div>
      );
    }

    // Default table view for other results
    return (
      <div className="space-y-2 mt-2">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">{results.length} results</Badge>
          <Button size="sm" variant="ghost" onClick={() => copyResults(results)}>
            <Copy className="h-3 w-3" />
          </Button>
        </div>
        <div className="max-h-48 overflow-y-auto text-sm">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-1 text-left">Name</th>
                <th className="p-1 text-left">Category</th>
                <th className="p-1 text-left">Email</th>
              </tr>
            </thead>
            <tbody>
              {results.slice(0, 20).map((row: any, i: number) => (
                <tr key={i} className="border-b border-muted/30">
                  <td className="p-1 truncate max-w-24">{row.name}</td>
                  <td className="p-1 truncate max-w-20">{row.category}</td>
                  <td className="p-1 truncate max-w-24">{row.decision_maker_email || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {results.length > 20 && (
            <p className="text-muted-foreground text-xs text-center p-2">
              Showing 20 of {results.length} results
            </p>
          )}
        </div>
      </div>
    );
  };

  const ChatContent = () => (
    <>
      {/* Quick Actions */}
      {messages.length === 0 && (
        <div className="p-3 border-b space-y-2">
          <p className="text-xs text-muted-foreground">Quick actions:</p>
          <div className="flex flex-wrap gap-1">
            {quickActions.map((action) => (
              <Button
                key={action.label}
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={() => sendMessage(action.query)}
                disabled={isLoading}
              >
                <action.icon className="h-3 w-3 mr-1" />
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <Bot className="h-8 w-8 mx-auto mb-2 text-primary/50" />
              <p className="text-sm">Ask me anything about your lead data!</p>
              <p className="text-xs mt-1">Try "Find duplicate companies" or "Show missing emails"</p>
            </div>
          )}
          
          {messages.map((message, i) => (
            <div
              key={i}
              className={cn(
                "flex",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-lg p-3 text-sm",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                )}
              >
                <p>{message.content}</p>
                {message.error && (
                  <p className="text-destructive text-xs mt-1">Error: {message.error}</p>
                )}
                {message.role === "assistant" && message.results && renderResults(message)}
                {message.action_suggestion && (
                  <p className="text-xs text-muted-foreground mt-2 italic">
                    💡 {message.action_suggestion}
                  </p>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-lg p-3">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce delay-100" />
                  <div className="w-2 h-2 bg-primary/50 rounded-full animate-bounce delay-200" />
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-3 border-t flex gap-2">
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your leads..."
          disabled={isLoading}
          className="flex-1 text-sm"
        />
        <Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </>
  );

  const deleteDialogContent = getDeleteDialogContent();

  if (!isOpen) {
    return (
      <>
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50"
          size="icon"
        >
          <Bot className="h-6 w-6" />
        </Button>
        
        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteConfirmation} onOpenChange={() => setDeleteConfirmation(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-destructive" />
                {deleteDialogContent.title}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {deleteDialogContent.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  // Expanded mode uses a dialog
  if (isExpanded) {
    return (
      <>
        <Dialog open={isExpanded} onOpenChange={setIsExpanded}>
          <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
            <DialogHeader className="p-4 border-b flex flex-row items-center justify-between space-y-0">
              <DialogTitle className="text-lg font-medium flex items-center gap-2">
                <Bot className="h-5 w-5 text-primary" />
                Lead Pool AI Assistant
              </DialogTitle>
              <div className="flex gap-1">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8"
                  onClick={() => setMessages([])}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </DialogHeader>
            <div className="flex-1 flex flex-col overflow-hidden">
              <ChatContent />
            </div>
          </DialogContent>
        </Dialog>
        
        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteConfirmation} onOpenChange={() => setDeleteConfirmation(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-destructive" />
                {deleteDialogContent.title}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {deleteDialogContent.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  return (
    <>
      <Card className={cn(
        "fixed bottom-6 right-6 z-50 shadow-xl transition-all duration-200",
        isMinimized ? "w-72 h-14" : "w-96 h-[500px]"
      )}>
        <CardHeader className="p-3 border-b flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary" />
            Lead Pool AI
          </CardTitle>
          <div className="flex gap-1">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6"
              onClick={() => setIsExpanded(true)}
              title="Expand"
            >
              <Expand className="h-3 w-3" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6"
              onClick={() => setIsMinimized(!isMinimized)}
            >
              {isMinimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </CardHeader>

        {!isMinimized && (
          <CardContent className="p-0 flex flex-col h-[calc(100%-56px)]">
            <ChatContent />
          </CardContent>
        )}
      </Card>
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteConfirmation} onOpenChange={() => setDeleteConfirmation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              {deleteDialogContent.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteDialogContent.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
