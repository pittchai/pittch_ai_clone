import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { 
  ArrowLeft, 
  FileText, 
  Clock, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  DollarSign,
  Calendar,
  Building2,
  Mail,
  Pencil,
  Eye,
  RefreshCw,
  Archive
} from "lucide-react";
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
}

interface InvoiceStatusTrackerProps {
  invoice: Invoice;
  onBack: () => void;
  onStatusUpdate: () => void;
  onEditEmail?: () => void;
  onViewFull?: () => void;
  onArchive?: () => void;
}

export function InvoiceStatusTracker({ invoice, onBack, onStatusUpdate, onEditEmail, onViewFull, onArchive }: InvoiceStatusTrackerProps) {
  const [status, setStatus] = useState(invoice.status);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const handleArchive = async () => {
    setIsArchiving(true);
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ 
          archived: true,
          archived_at: new Date().toISOString()
        })
        .eq('id', invoice.id);

      if (error) throw error;
      
      toast.success('Invoice archived');
      onArchive?.();
      onBack();
    } catch (error) {
      console.error('Error archiving invoice:', error);
      toast.error('Failed to archive invoice');
    } finally {
      setIsArchiving(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setIsUpdating(true);
    try {
      const updateData: any = { status: newStatus };
      
      // Set timestamps based on status change
      if (newStatus === 'paid' && invoice.status !== 'paid') {
        updateData.paid_at = new Date().toISOString();
      }
      if (newStatus === 'sent' && invoice.status === 'draft') {
        updateData.sent_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('invoices')
        .update(updateData)
        .eq('id', invoice.id);

      if (error) throw error;

      // If marked as paid and linked to a campaign brand, sync with deals
      if (newStatus === 'paid' && invoice.brand_id) {
        await syncDealOnPayment();
      }

      setStatus(newStatus);
      toast.success(`Invoice marked as ${newStatus}`);
      onStatusUpdate();
    } catch (error) {
      console.error('Error updating invoice status:', error);
      toast.error('Failed to update invoice status');
    } finally {
      setIsUpdating(false);
    }
  };

  const syncDealOnPayment = async (isManualSync = false) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.log('[syncDealOnPayment] No user found');
        return;
      }

      console.log('[syncDealOnPayment] Starting sync for invoice:', invoice.id, 'brand_id:', invoice.brand_id);

      // Step 1: Get the brand's campaign_id
      let campaignId: string | null = null;
      if (invoice.brand_id) {
        const { data: brand, error: brandError } = await supabase
          .from('brands')
          .select('campaign_id')
          .eq('id', invoice.brand_id)
          .maybeSingle();
        
        if (brandError) {
          console.error('[syncDealOnPayment] Error fetching brand:', brandError);
        }
        campaignId = brand?.campaign_id || null;
        console.log('[syncDealOnPayment] Found campaign_id:', campaignId);
      }

      // Step 2: Check if deal exists and its current status
      const { data: existingDeal, error: dealError } = await supabase
        .from('deals')
        .select('id, status, campaign_id')
        .eq('brand_id', invoice.brand_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (dealError) {
        console.error('[syncDealOnPayment] Error fetching existing deal:', dealError);
      }

      console.log('[syncDealOnPayment] Existing deal:', existingDeal);

      // For manual sync, we should update counter if deal exists but campaign wasn't linked
      const wasAlreadyWon = existingDeal?.status === 'won';
      const needsCampaignLink = existingDeal && !existingDeal.campaign_id && campaignId;

      if (existingDeal) {
        // Update existing deal to won with invoice amount and campaign_id
        const { error } = await supabase
          .from('deals')
          .update({ 
            status: 'won', 
            amount: invoice.amount,
            campaign_id: campaignId || existingDeal.campaign_id,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingDeal.id);

        if (error) {
          console.error('[syncDealOnPayment] Error updating deal:', error);
        } else {
          console.log('[syncDealOnPayment] Deal updated successfully');
          if (isManualSync) {
            toast.success(`Deal synced to campaign! $${invoice.amount.toLocaleString()}`);
          } else {
            toast.success(`Deal updated to Won! $${invoice.amount.toLocaleString()} added to revenue`);
          }
        }
      } else {
        // Create a new deal with won status
        const { error } = await supabase
          .from('deals')
          .insert({
            user_id: user.id,
            brand_id: invoice.brand_id,
            brand_name: invoice.brand_name,
            campaign_id: campaignId,
            status: 'won',
            amount: invoice.amount
          });

        if (error) {
          console.error('[syncDealOnPayment] Error creating deal:', error);
        } else {
          console.log('[syncDealOnPayment] New deal created');
          toast.success(`New deal created as Won! $${invoice.amount.toLocaleString()} added to revenue`);
        }
      }

      // Step 3: Update campaign deals_won counter
      // Increment if: (not already won) OR (manual sync and deal wasn't linked to campaign before)
      const shouldIncrementCounter = campaignId && (!wasAlreadyWon || (isManualSync && needsCampaignLink));
      
      console.log('[syncDealOnPayment] Should increment counter:', shouldIncrementCounter, {
        campaignId,
        wasAlreadyWon,
        isManualSync,
        needsCampaignLink
      });

      if (shouldIncrementCounter) {
        const { data: campaign, error: campaignFetchError } = await supabase
          .from('campaigns')
          .select('deals_won')
          .eq('id', campaignId)
          .maybeSingle();

        if (campaignFetchError) {
          console.error('[syncDealOnPayment] Error fetching campaign:', campaignFetchError);
        }

        if (campaign) {
          const { error: campaignUpdateError } = await supabase
            .from('campaigns')
            .update({ 
              deals_won: (campaign.deals_won || 0) + 1 
            })
            .eq('id', campaignId);

          if (campaignUpdateError) {
            console.error('[syncDealOnPayment] Error updating campaign deals_won:', campaignUpdateError);
          } else {
            console.log('[syncDealOnPayment] Campaign deals_won incremented to:', (campaign.deals_won || 0) + 1);
          }
        }
      }

      onStatusUpdate();
    } catch (error) {
      console.error('[syncDealOnPayment] Error:', error);
      toast.error('Failed to sync deal');
    }
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await syncDealOnPayment(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return currency === 'USD' ? `$${amount.toFixed(2)}` : `${currency} ${amount.toFixed(2)}`;
  };

  const getStatusIcon = (s: string) => {
    switch (s) {
      case 'draft': return <FileText className="h-5 w-5 text-muted-foreground" />;
      case 'sent': return <Clock className="h-5 w-5 text-blue-500" />;
      case 'paid': return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'overdue': return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'cancelled': return <XCircle className="h-5 w-5 text-red-500" />;
      default: return <FileText className="h-5 w-5" />;
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'draft': return <Badge variant="secondary">Draft</Badge>;
      case 'sent': return <Badge variant="secondary" className="bg-blue-100 text-blue-700">Sent</Badge>;
      case 'paid': return <Badge variant="secondary" className="bg-green-100 text-green-700">Paid</Badge>;
      case 'overdue': return <Badge variant="secondary" className="bg-orange-100 text-orange-700">Overdue</Badge>;
      case 'cancelled': return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge variant="secondary">{s}</Badge>;
    }
  };

  const deliverables = Array.isArray(invoice.deliverables) ? invoice.deliverables : [];
  const isDraft = status === 'draft';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Invoices
        </Button>
        
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="text-muted-foreground hover:text-destructive hover:border-destructive">
              <Archive className="h-4 w-4 mr-2" />
              Archive
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Invoice?</AlertDialogTitle>
              <AlertDialogDescription>
                This will move invoice <span className="font-medium">{invoice.invoice_number}</span> for {invoice.brand_name} to your archived invoices. You can restore it later from the archived view.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleArchive}
                disabled={isArchiving}
                className="bg-destructive hover:bg-destructive/90"
              >
                {isArchiving ? 'Archiving...' : 'Archive Invoice'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Header with Status */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            {getStatusIcon(status)}
            <h2 className="text-2xl font-bold">{invoice.invoice_number}</h2>
            {getStatusBadge(status)}
          </div>
          <p className="text-muted-foreground mt-1">{invoice.brand_name}</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold">{formatCurrency(invoice.amount, invoice.currency)}</p>
          <p className="text-sm text-muted-foreground">
            Due: {format(new Date(invoice.due_date), 'MMM d, yyyy')}
          </p>
        </div>
      </div>

      {/* Status Update Card */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-lg">Update Payment Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <Select value={status} onValueChange={handleStatusChange} disabled={isUpdating}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            
            {status !== 'paid' && (
              <Button 
                onClick={() => handleStatusChange('paid')}
                disabled={isUpdating}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Mark as Paid
              </Button>
            )}

            {status === 'paid' && invoice.brand_id && (
              <Button 
                variant="outline"
                onClick={handleManualSync}
                disabled={isSyncing}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Syncing...' : 'Sync to Campaign'}
              </Button>
            )}

            {isDraft && onEditEmail && (
              <Button 
                variant="outline"
                onClick={onEditEmail}
              >
                <Pencil className="h-4 w-4 mr-2" />
                Edit Email
              </Button>
            )}

            {!isDraft && onViewFull && (
              <Button 
                variant="outline"
                onClick={onViewFull}
              >
                <Eye className="h-4 w-4 mr-2" />
                View Full Invoice & Emails
              </Button>
            )}
          </div>

          {isUpdating && (
            <p className="text-sm text-muted-foreground">Updating...</p>
          )}
        </CardContent>
      </Card>

      {/* Invoice Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Brand Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Brand Name</p>
              <p className="font-medium">{invoice.brand_name}</p>
            </div>
            {invoice.brand_contact_name && (
              <div>
                <p className="text-sm text-muted-foreground">Contact Name</p>
                <p className="font-medium">{invoice.brand_contact_name}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">Contact Email</p>
              <p className="font-medium flex items-center gap-2">
                <Mail className="h-4 w-4" />
                {invoice.brand_contact_email}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Created</span>
              <span className="font-medium">{format(new Date(invoice.created_at), 'MMM d, yyyy')}</span>
            </div>
            {invoice.sent_at && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Sent</span>
                <span className="font-medium text-blue-600">{format(new Date(invoice.sent_at), 'MMM d, yyyy')}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Due Date</span>
              <span className="font-medium">{format(new Date(invoice.due_date), 'MMM d, yyyy')}</span>
            </div>
            {invoice.paid_at && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Paid</span>
                <span className="font-medium text-green-600">{format(new Date(invoice.paid_at), 'MMM d, yyyy')}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Deliverables */}
      {deliverables.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Deliverables
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {deliverables.map((item: any, index: number) => (
                <div key={index} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="font-medium">{item.description}</p>
                    <p className="text-sm text-muted-foreground">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-semibold">{formatCurrency(item.quantity * item.rate, invoice.currency)}</p>
                </div>
              ))}
              <div className="flex items-center justify-between pt-4 border-t border-border mt-4">
                <p className="font-bold">Total</p>
                <p className="font-bold text-lg">{formatCurrency(invoice.amount, invoice.currency)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {invoice.notes && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-lg">Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{invoice.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
