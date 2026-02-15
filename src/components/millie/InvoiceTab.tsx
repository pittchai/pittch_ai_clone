import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Plus, FileText, Clock, CheckCircle, AlertTriangle, XCircle, ArrowLeft, DollarSign, RefreshCw, Link2, Link2Off, Archive, Filter, Search } from "lucide-react";
import { InvoiceForm } from "./InvoiceForm";
import { InvoicePreview } from "./InvoicePreview";
import { InvoiceStatusTracker } from "./InvoiceStatusTracker";
import { InvoiceEditor } from "./InvoiceEditor";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { toast } from "sonner";

interface Invoice {
  id: string;
  brand_name: string;
  brand_contact_email: string;
  brand_contact_name: string | null;
  brand_id: string | null;
  invoice_number: string;
  amount: number;
  currency: string;
  due_date: string;
  status: string;
  created_at: string;
  paid_at: string | null;
  sent_at: string | null;
  deliverables: any;
  payment_terms: string;
  notes: string | null;
  invoice_email_subject?: string | null;
  invoice_email_body?: string | null;
  archived?: boolean;
  archived_at?: string | null;
}

interface InvoiceTabProps {
  creatorName?: string;
  preselectedBrandId?: string | null;
  preselectedBrandName?: string | null;
  autoStartCreate?: boolean;
}

export function InvoiceTab({ 
  creatorName: propCreatorName, 
  preselectedBrandId,
  preselectedBrandName,
  autoStartCreate = false
}: InvoiceTabProps) {
  const [creatorName, setCreatorName] = useState(propCreatorName || '');
  const [view, setView] = useState<'list' | 'create' | 'preview' | 'detail' | 'edit'>('list');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [generatedInvoice, setGeneratedInvoice] = useState<any>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editReadOnly, setEditReadOnly] = useState(false);
  const [syncingInvoiceId, setSyncingInvoiceId] = useState<string | null>(null);
  const [syncedBrandIds, setSyncedBrandIds] = useState<Set<string>>(new Set());
  const [isBulkSyncing, setIsBulkSyncing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchInvoices();
    fetchSyncedDeals();
    if (!propCreatorName) {
      fetchCreatorName();
    }
  }, [propCreatorName]);

  // Auto-start create mode when preselectedBrandId is provided
  useEffect(() => {
    if (autoStartCreate && preselectedBrandId) {
      setView('create');
    }
  }, [autoStartCreate, preselectedBrandId]);

  const fetchCreatorName = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user.id)
          .single();
        if (data?.full_name) {
          setCreatorName(data.full_name);
        }
      }
    } catch (error) {
      console.error('Error fetching creator name:', error);
    }
  };

  const fetchInvoices = async () => {
    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('id, brand_name, brand_contact_email, brand_contact_name, brand_id, invoice_number, amount, currency, due_date, status, created_at, paid_at, sent_at, deliverables, payment_terms, notes, invoice_email_subject, invoice_email_body, archived, archived_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInvoices(data || []);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSyncedDeals = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get deals that are linked to campaigns (synced)
      const { data: deals } = await supabase
        .from('deals')
        .select('brand_id, campaign_id')
        .eq('user_id', user.id)
        .eq('status', 'won')
        .not('campaign_id', 'is', null);

      if (deals) {
        const syncedIds = new Set(deals.map(d => d.brand_id).filter(Boolean) as string[]);
        setSyncedBrandIds(syncedIds);
      }
    } catch (error) {
      console.error('Error fetching synced deals:', error);
    }
  };

  // Filter invoices based on archived status, status filter, and search query
  const filteredInvoices = useMemo(() => {
    let filtered = invoices.filter(inv => showArchived ? inv.archived : !inv.archived);
    
    // Apply status filter
    if (statusFilter !== 'all') {
      if (statusFilter === 'sent') {
        // "Sent" means all non-draft invoices
        filtered = filtered.filter(inv => inv.status !== 'draft');
      } else {
        filtered = filtered.filter(inv => inv.status === statusFilter);
      }
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(inv => 
        inv.brand_name.toLowerCase().includes(query) ||
        inv.invoice_number.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }, [invoices, showArchived, statusFilter, searchQuery]);

  const archivedCount = useMemo(() => {
    return invoices.filter(inv => inv.archived).length;
  }, [invoices]);

  // Calculate summary stats with dollar amounts (only for non-archived)
  const stats = useMemo(() => {
    const activeInvoices = invoices.filter(inv => !inv.archived);
    const total = activeInvoices.reduce((sum, inv) => sum + inv.amount, 0);
    const paid = activeInvoices.filter(i => i.status === 'paid');
    const paidAmount = paid.reduce((sum, inv) => sum + inv.amount, 0);
    const pending = activeInvoices.filter(i => i.status === 'sent' || i.status === 'draft');
    const pendingAmount = pending.reduce((sum, inv) => sum + inv.amount, 0);
    const overdue = activeInvoices.filter(i => i.status === 'overdue');
    const overdueAmount = overdue.reduce((sum, inv) => sum + inv.amount, 0);
    
    return {
      total: { count: activeInvoices.length, amount: total },
      paid: { count: paid.length, amount: paidAmount },
      pending: { count: pending.length, amount: pendingAmount },
      overdue: { count: overdue.length, amount: overdueAmount }
    };
  }, [invoices]);

  const handleInvoiceClick = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setView('detail');
  };

  const handleInvoiceGenerated = (data: any) => {
    setGeneratedInvoice(data);
    setView('preview');
  };

  const handleSaveComplete = () => {
    // Keep the preview open - user can continue to Email/Reminders tabs
    // Only called when user manually clicks "Back to Invoices"
    setView('list');
    setGeneratedInvoice(null);
    fetchInvoices();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'draft': return <FileText className="h-4 w-4 text-gray-500" />;
      case 'sent': return <Clock className="h-4 w-4 text-blue-500" />;
      case 'paid': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'overdue': return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case 'cancelled': return <XCircle className="h-4 w-4 text-red-500" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft': return <Badge variant="secondary">Draft</Badge>;
      case 'sent': return <Badge variant="secondary" className="bg-blue-100 text-blue-700">Sent</Badge>;
      case 'paid': return <Badge variant="secondary" className="bg-green-100 text-green-700">Paid</Badge>;
      case 'overdue': return <Badge variant="secondary" className="bg-orange-100 text-orange-700">Overdue</Badge>;
      case 'cancelled': return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return currency === 'USD' ? `$${amount.toFixed(2)}` : `${currency} ${amount.toFixed(2)}`;
  };

  const handleSyncToCampaign = async (e: React.MouseEvent, invoice: Invoice) => {
    e.stopPropagation(); // Prevent card click
    setSyncingInvoiceId(invoice.id);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in");
        return;
      }

      // Get brand's campaign_id
      let campaignId: string | null = null;
      if (invoice.brand_id) {
        const { data: brand } = await supabase
          .from('brands')
          .select('campaign_id')
          .eq('id', invoice.brand_id)
          .maybeSingle();
        
        campaignId = brand?.campaign_id || null;
      }

      if (!campaignId) {
        toast.error("No campaign found for this brand");
        return;
      }

      // Check existing deal
      const { data: existingDeal } = await supabase
        .from('deals')
        .select('id, status, campaign_id')
        .eq('brand_id', invoice.brand_id)
        .eq('user_id', user.id)
        .maybeSingle();

      const wasAlreadyWon = existingDeal?.status === 'won';
      const needsCampaignLink = existingDeal && !existingDeal.campaign_id && campaignId;

      if (existingDeal) {
        await supabase
          .from('deals')
          .update({ 
            status: 'won', 
            amount: invoice.amount,
            campaign_id: campaignId || existingDeal.campaign_id,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingDeal.id);
      } else {
        await supabase
          .from('deals')
          .insert({
            user_id: user.id,
            brand_id: invoice.brand_id,
            brand_name: invoice.brand_name,
            campaign_id: campaignId,
            status: 'won',
            amount: invoice.amount
          });
      }

      // Update campaign counter if needed
      if (campaignId && (!wasAlreadyWon || needsCampaignLink)) {
        const { data: campaign } = await supabase
          .from('campaigns')
          .select('deals_won')
          .eq('id', campaignId)
          .maybeSingle();

        if (campaign) {
          await supabase
            .from('campaigns')
            .update({ deals_won: (campaign.deals_won || 0) + 1 })
            .eq('id', campaignId);
        }
      }

      toast.success("Synced to campaign!");
      fetchInvoices();
      fetchSyncedDeals();
    } catch (error) {
      console.error('Error syncing:', error);
      toast.error("Failed to sync");
    } finally {
      setSyncingInvoiceId(null);
    }
  };

  // Get unsynced paid invoices
  const unsyncedPaidInvoices = useMemo(() => {
    return invoices.filter(inv => 
      inv.status === 'paid' && 
      inv.brand_id && 
      !syncedBrandIds.has(inv.brand_id)
    );
  }, [invoices, syncedBrandIds]);

  const handleBulkSync = async () => {
    if (unsyncedPaidInvoices.length === 0) {
      toast.info("All paid invoices are already synced");
      return;
    }

    setIsBulkSyncing(true);
    let syncedCount = 0;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in");
        return;
      }

      for (const invoice of unsyncedPaidInvoices) {
        if (!invoice.brand_id) continue;

        // Get brand's campaign_id
        const { data: brand } = await supabase
          .from('brands')
          .select('campaign_id')
          .eq('id', invoice.brand_id)
          .maybeSingle();

        const campaignId = brand?.campaign_id;
        if (!campaignId) continue;

        // Check existing deal
        const { data: existingDeal } = await supabase
          .from('deals')
          .select('id, status, campaign_id')
          .eq('brand_id', invoice.brand_id)
          .eq('user_id', user.id)
          .maybeSingle();

        const wasAlreadyWon = existingDeal?.status === 'won';
        const needsCampaignLink = existingDeal && !existingDeal.campaign_id;

        if (existingDeal) {
          await supabase
            .from('deals')
            .update({ 
              status: 'won', 
              amount: invoice.amount,
              campaign_id: campaignId || existingDeal.campaign_id,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingDeal.id);
        } else {
          await supabase
            .from('deals')
            .insert({
              user_id: user.id,
              brand_id: invoice.brand_id,
              brand_name: invoice.brand_name,
              campaign_id: campaignId,
              status: 'won',
              amount: invoice.amount
            });
        }

        // Update campaign counter if needed
        if (!wasAlreadyWon || needsCampaignLink) {
          const { data: campaign } = await supabase
            .from('campaigns')
            .select('deals_won')
            .eq('id', campaignId)
            .maybeSingle();

          if (campaign) {
            await supabase
              .from('campaigns')
              .update({ deals_won: (campaign.deals_won || 0) + 1 })
              .eq('id', campaignId);
          }
        }

        syncedCount++;
      }

      toast.success(`Synced ${syncedCount} invoice${syncedCount > 1 ? 's' : ''} to campaigns`);
      fetchInvoices();
      fetchSyncedDeals();
    } catch (error) {
      console.error('Error bulk syncing:', error);
      toast.error("Failed to sync some invoices");
    } finally {
      setIsBulkSyncing(false);
    }
  };

  // Edit View (full invoice editor with tabs)
  if (view === 'edit' && selectedInvoice) {
    return (
      <InvoiceEditor
        invoice={selectedInvoice}
        onBack={() => {
          setView('list');
          setSelectedInvoice(null);
          setEditReadOnly(false);
        }}
        onStatusUpdate={() => {
          fetchInvoices();
        }}
        readOnly={editReadOnly}
      />
    );
  }

  // Detail View
  if (view === 'detail' && selectedInvoice) {
    return (
      <InvoiceStatusTracker 
        invoice={selectedInvoice} 
        onBack={() => {
          setView('list');
          setSelectedInvoice(null);
        }}
        onStatusUpdate={() => {
          fetchInvoices();
        }}
        onEditEmail={() => {
          setEditReadOnly(false);
          setView('edit');
        }}
        onViewFull={() => {
          setEditReadOnly(true);
          setView('edit');
        }}
      />
    );
  }

  // Create View
  if (view === 'create') {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setView('list')} className="mb-2">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Invoices
        </Button>
        <InvoiceForm creatorName={creatorName} onInvoiceGenerated={handleInvoiceGenerated} />
      </div>
    );
  }

  // Preview View
  if (view === 'preview' && generatedInvoice) {
    return (
      <div className="space-y-4">
        <InvoicePreview 
          invoiceData={generatedInvoice} 
          onSave={handleSaveComplete} 
          onBack={() => setView('list')}
        />
      </div>
    );
  }

  // List View
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search brand or invoice #"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-background"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] bg-background">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent className="bg-background">
              <SelectItem value="all">All Invoices</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Button 
            variant={showArchived ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
          >
            <Archive className="h-4 w-4 mr-2" />
            {showArchived ? 'Show Active' : `Archived (${archivedCount})`}
          </Button>
          {!showArchived && unsyncedPaidInvoices.length > 0 && (
            <Button 
              variant="outline" 
              onClick={handleBulkSync}
              disabled={isBulkSyncing}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isBulkSyncing ? 'animate-spin' : ''}`} />
              {isBulkSyncing ? 'Syncing...' : `Sync All (${unsyncedPaidInvoices.length})`}
            </Button>
          )}
          <Button onClick={() => setView('create')} className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" />
            New Invoice
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      {invoices.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
          <Card className="bg-card border-border">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <p className="text-[10px] sm:text-xs text-muted-foreground">Total Invoices</p>
              </div>
              <p className="text-lg sm:text-2xl font-bold">${stats.total.amount.toLocaleString()}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{stats.total.count} invoices</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <p className="text-[10px] sm:text-xs text-muted-foreground">Paid</p>
              </div>
              <p className="text-lg sm:text-2xl font-bold text-green-600">${stats.paid.amount.toLocaleString()}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{stats.paid.count} invoices</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <Clock className="h-4 w-4 text-blue-500" />
                <p className="text-[10px] sm:text-xs text-muted-foreground">Pending</p>
              </div>
              <p className="text-lg sm:text-2xl font-bold text-blue-600">${stats.pending.amount.toLocaleString()}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{stats.pending.count} invoices</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <AlertTriangle className="h-4 w-4 text-orange-500" />
                <p className="text-[10px] sm:text-xs text-muted-foreground">Overdue</p>
              </div>
              <p className="text-lg sm:text-2xl font-bold text-orange-600">${stats.overdue.amount.toLocaleString()}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">{stats.overdue.count} invoices</p>
            </CardContent>
          </Card>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : filteredInvoices.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="flex flex-col items-center justify-center py-12">
            {showArchived ? (
              <>
                <Archive className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No archived invoices</h3>
                <p className="text-sm text-muted-foreground mb-4 text-center">
                  Archived invoices will appear here
                </p>
                <Button variant="outline" onClick={() => setShowArchived(false)}>
                  View Active Invoices
                </Button>
              </>
            ) : (
              <>
                <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No invoices yet</h3>
                <p className="text-sm text-muted-foreground mb-4 text-center">
                  Create your first invoice with AI-generated payment reminders
                </p>
                <Button onClick={() => setView('create')} className="bg-primary hover:bg-primary/90">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Invoice
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <ScrollArea className="h-[500px]">
          <div className="space-y-3">
            {filteredInvoices.map((invoice) => (
              <Card 
                key={invoice.id} 
                className={`bg-card border-border hover:shadow-md transition-shadow cursor-pointer ${invoice.archived ? 'opacity-75' : ''}`}
                onClick={() => handleInvoiceClick(invoice)}
              >
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="shrink-0">{getStatusIcon(invoice.status)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium truncate max-w-[160px] sm:max-w-none">{invoice.brand_name}</p>
                          {getStatusBadge(invoice.status)}
                          {invoice.archived && (
                            <Badge variant="secondary" className="bg-gray-100 text-gray-600">
                              Archived
                            </Badge>
                          )}
                          {!invoice.archived && invoice.status === 'paid' && invoice.brand_id && syncedBrandIds.has(invoice.brand_id) && (
                            <Badge variant="secondary" className="bg-green-100 text-green-700 flex items-center gap-1">
                              <Link2 className="h-3 w-3" />
                              Synced
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{invoice.invoice_number}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      {!invoice.archived && invoice.status === 'paid' && invoice.brand_id && !syncedBrandIds.has(invoice.brand_id) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => handleSyncToCampaign(e, invoice)}
                          disabled={syncingInvoiceId === invoice.id}
                          className="text-orange-600 border-orange-300 hover:bg-orange-50"
                        >
                          <Link2Off className={`h-3 w-3 mr-1 ${syncingInvoiceId === invoice.id ? 'animate-spin' : ''}`} />
                          {syncingInvoiceId === invoice.id ? 'Syncing...' : 'Sync'}
                        </Button>
                      )}
                      <div className="text-right shrink-0">
                        <p className="font-semibold whitespace-nowrap">{formatCurrency(invoice.amount, invoice.currency)}</p>
                        <p className="text-xs text-muted-foreground whitespace-nowrap">
                          Due: {format(new Date(invoice.due_date), 'MMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
