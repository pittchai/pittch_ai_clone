import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { Download, Mail, Copy, Check, FileText, Clock, AlertTriangle, AlertCircle, Loader2, Pencil, ArrowLeft, Send, CalendarClock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { format, addDays } from "date-fns";
import { PayNowButtons, formatPaymentLinksForPDF } from "./PayNowButtons";
import { useGmailConnection } from "@/hooks/useGmailConnection";
import { GmailConnectionPrompt } from "@/components/GmailConnectionPrompt";
import { useActionGate } from "@/hooks/useActionGate";
import UpgradeModal from "@/components/upgrade/UpgradeModal";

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
  creator_email?: string | null;
  creator_phone?: string | null;
  creator_address?: string | null;
  payment_links?: any;
}

interface Reminder {
  id: string;
  reminder_type: string;
  subject: string;
  body: string;
  days_offset: number;
  sent_at: string | null;
}

interface InvoiceEditorProps {
  invoice: Invoice;
  onBack: () => void;
  onStatusUpdate: () => void;
  readOnly?: boolean;
}

export function InvoiceEditor({ invoice, onBack, onStatusUpdate, readOnly = false }: InvoiceEditorProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("invoice");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isLoadingReminders, setIsLoadingReminders] = useState(true);

  // Gmail connection
  const { isConnected: isGmailConnected, connectedEmail, loading: gmailLoading } = useGmailConnection();
  const [showGmailPrompt, setShowGmailPrompt] = useState(false);
  
  // Action gating for free users
  const { checkAndGate, showUpgradeModal, blockedAction, setShowUpgradeModal } = useActionGate();

  // Editable email state
  const [invoiceEmail, setInvoiceEmail] = useState({
    subject: invoice.invoice_email_subject || '',
    body: invoice.invoice_email_body || ''
  });

  // Edit mode states
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingReminder, setEditingReminder] = useState<string | null>(null);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [isSavingReminder, setIsSavingReminder] = useState(false);

  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [sendingReminder, setSendingReminder] = useState<string | null>(null);
  const [isCreatingReminders, setIsCreatingReminders] = useState(false);
  const [deletingReminder, setDeletingReminder] = useState<string | null>(null);

  useEffect(() => {
    fetchReminders();
  }, [invoice.id]);

  const fetchReminders = async () => {
    try {
      const { data, error } = await supabase
        .from('invoice_reminders')
        .select('*')
        .eq('invoice_id', invoice.id)
        .order('days_offset', { ascending: true });

      if (error) throw error;
      
      // If no reminders exist for a draft invoice, create default ones
      if ((!data || data.length === 0) && invoice.status === 'draft') {
        await createDefaultReminders();
      } else {
        setReminders(data || []);
        setIsLoadingReminders(false);
      }
    } catch (error) {
      console.error('Error fetching reminders:', error);
      setIsLoadingReminders(false);
    }
  };

  const createDefaultReminders = async () => {
    try {
      const defaultReminders = [
        {
          invoice_id: invoice.id,
          reminder_type: 'upcoming',
          subject: `Payment reminder: Invoice ${invoice.invoice_number} due soon`,
          body: `Hi ${invoice.brand_contact_name || 'there'},\n\nThis is a friendly reminder that invoice ${invoice.invoice_number} for ${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.amount} is due in 3 days.\n\nPlease let me know if you have any questions.\n\nBest regards`,
          days_offset: -3
        },
        {
          invoice_id: invoice.id,
          reminder_type: 'due',
          subject: `Invoice ${invoice.invoice_number} is due today`,
          body: `Hi ${invoice.brand_contact_name || 'there'},\n\nJust a quick reminder that invoice ${invoice.invoice_number} for ${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.amount} is due today.\n\nPlease let me know once payment has been processed.\n\nThank you!`,
          days_offset: 0
        },
        {
          invoice_id: invoice.id,
          reminder_type: 'late',
          subject: `Payment overdue: Invoice ${invoice.invoice_number}`,
          body: `Hi ${invoice.brand_contact_name || 'there'},\n\nI wanted to follow up on invoice ${invoice.invoice_number} for ${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.amount}, which is now a week past due.\n\nPlease let me know when I can expect payment, or if there are any issues I can help resolve.\n\nThank you`,
          days_offset: 7
        },
        {
          invoice_id: invoice.id,
          reminder_type: 'escalation',
          subject: `Urgent: Invoice ${invoice.invoice_number} - Final Notice`,
          body: `Hi ${invoice.brand_contact_name || 'there'},\n\nThis is a final reminder regarding invoice ${invoice.invoice_number} for ${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.amount}, which is now significantly overdue.\n\nPlease process this payment as soon as possible to avoid any further action.\n\nIf you're experiencing difficulties, please reach out so we can discuss options.\n\nThank you`,
          days_offset: 14
        }
      ];

      const { data, error } = await supabase
        .from('invoice_reminders')
        .insert(defaultReminders)
        .select();

      if (error) throw error;
      setReminders(data || []);
      toast.success("Reminders created successfully");
    } catch (error) {
      console.error('Error creating default reminders:', error);
      toast.error("Failed to create reminders");
    } finally {
      setIsLoadingReminders(false);
      setIsCreatingReminders(false);
    }
  };

  const handleCreateReminders = async () => {
    setIsCreatingReminders(true);
    await createDefaultReminders();
  };

  const deleteReminder = async (reminderId: string) => {
    setDeletingReminder(reminderId);
    try {
      const { error } = await supabase
        .from('invoice_reminders')
        .delete()
        .eq('id', reminderId);

      if (error) throw error;

      setReminders(prev => prev.filter(r => r.id !== reminderId));
      toast.success("Reminder deleted");
    } catch (error) {
      console.error('Error deleting reminder:', error);
      toast.error("Failed to delete reminder");
    } finally {
      setDeletingReminder(null);
    }
  };

  const copyToClipboard = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const generatePDFDocument = (): jsPDF => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const deliverables = Array.isArray(invoice.deliverables) ? invoice.deliverables : [];
    const paymentLinks = invoice.payment_links || {};
    
    // Header
    doc.setFontSize(24);
    doc.setTextColor(0, 0, 0);
    doc.text("INVOICE", pageWidth / 2, 25, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(invoice.invoice_number, pageWidth / 2, 33, { align: "center" });
    
    // From section
    let fromY = 50;
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("FROM:", 20, fromY);
    fromY += 7;
    doc.setTextColor(60, 60, 60);
    doc.text("Creator", 20, fromY);
    if (invoice.creator_email) {
      fromY += 5;
      doc.text(invoice.creator_email, 20, fromY);
    }
    if (invoice.creator_phone) {
      fromY += 5;
      doc.text(invoice.creator_phone, 20, fromY);
    }
    if (invoice.creator_address) {
      fromY += 5;
      const addressLines = doc.splitTextToSize(invoice.creator_address, 70);
      addressLines.forEach((line: string) => {
        doc.text(line, 20, fromY);
        fromY += 5;
      });
    }
    
    // To section
    doc.setTextColor(0, 0, 0);
    doc.text("TO:", pageWidth - 80, 50);
    doc.setTextColor(60, 60, 60);
    doc.text(invoice.brand_name, pageWidth - 80, 57);
    doc.text(invoice.brand_contact_name || "", pageWidth - 80, 64);
    doc.text(invoice.brand_contact_email, pageWidth - 80, 71);
    
    // Details
    const detailsY = Math.max(fromY + 10, 90);
    doc.setTextColor(0, 0, 0);
    doc.text(`Due Date: ${format(new Date(invoice.due_date), 'MMM d, yyyy')}`, 20, detailsY);
    doc.text(`Payment Terms: ${invoice.payment_terms}`, 20, detailsY + 7);
    
    // Table header
    const tableTop = detailsY + 20;
    doc.setFillColor(245, 245, 245);
    doc.rect(20, tableTop, pageWidth - 40, 10, "F");
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("Description", 25, tableTop + 7);
    doc.text("Qty", 110, tableTop + 7);
    doc.text("Rate", 130, tableTop + 7);
    doc.text("Total", 160, tableTop + 7);
    
    // Table rows
    let yPos = tableTop + 18;
    deliverables.forEach((item: any) => {
      doc.setTextColor(60, 60, 60);
      doc.text(item.description || '', 25, yPos);
      doc.text(String(item.quantity || 0), 110, yPos);
      doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${item.rate || 0}`, 130, yPos);
      doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${(item.quantity || 0) * (item.rate || 0)}`, 160, yPos);
      yPos += 10;
    });
    
    // Totals
    yPos += 10;
    doc.setDrawColor(200, 200, 200);
    doc.line(120, yPos - 5, pageWidth - 20, yPos - 5);
    
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text("TOTAL:", 130, yPos);
    doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.amount}`, 160, yPos);
    
    // Payment Methods with clickable links
    if (paymentLinks && Object.keys(paymentLinks).length > 0) {
      yPos += 20;
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text("PAYMENT METHODS", 20, yPos);
      yPos += 7;
      doc.setFontSize(10);
      const paymentInfo = formatPaymentLinksForPDF(paymentLinks);
      paymentInfo.forEach(({ label, value, isLink }) => {
        if (isLink) {
          doc.setTextColor(0, 112, 186); // Blue for links
          const linkUrl = value.startsWith('http') ? value : `https://${value}`;
          doc.textWithLink(`${label}: ${value}`, 20, yPos, { url: linkUrl });
        } else {
          doc.setTextColor(60, 60, 60);
          doc.text(`${label}: ${value}`, 20, yPos);
        }
        yPos += 6;
      });
    }
    
    return doc;
  };

  const generatePDFBase64 = (): string => {
    const doc = generatePDFDocument();
    return doc.output('datauristring').split(',')[1];
  };

  const downloadPDF = () => {
    const doc = generatePDFDocument();
    doc.save(`${invoice.invoice_number}.pdf`);
    toast.success("Invoice PDF downloaded");
  };

  const saveEmail = async () => {
    setIsSavingEmail(true);
    try {
      const { error } = await supabase
        .from('invoices')
        .update({
          invoice_email_subject: invoiceEmail.subject,
          invoice_email_body: invoiceEmail.body
        })
        .eq('id', invoice.id);

      if (error) throw error;

      toast.success("Invoice email updated");
      setEditingEmail(false);
      onStatusUpdate();
    } catch (error) {
      console.error('Error saving email:', error);
      toast.error('Failed to save email');
    } finally {
      setIsSavingEmail(false);
    }
  };

  const saveReminder = async (reminder: Reminder) => {
    setIsSavingReminder(true);
    try {
      const { error } = await supabase
        .from('invoice_reminders')
        .update({
          subject: reminder.subject,
          body: reminder.body,
          days_offset: reminder.days_offset
        })
        .eq('id', reminder.id);

      if (error) throw error;

      toast.success("Reminder updated");
      setEditingReminder(null);
    } catch (error) {
      console.error('Error saving reminder:', error);
      toast.error('Failed to save reminder');
    } finally {
      setIsSavingReminder(false);
    }
  };

  const sendInvoiceEmail = async () => {
    // Gate send invoice for free users
    if (!checkAndGate('send_invoice')) {
      return;
    }
    
    // Check Gmail connection first
    if (!isGmailConnected) {
      setShowGmailPrompt(true);
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to send invoice");
        return;
      }

      if (!invoice.brand_contact_email) {
        toast.error("No contact email provided");
        return;
      }

      setIsSending(true);

      const pdfBase64 = generatePDFBase64();

      const { error } = await supabase.functions.invoke('send-invoice-email', {
        body: {
          invoiceId: invoice.id,
          toEmail: invoice.brand_contact_email,
          toName: invoice.brand_contact_name,
          subject: invoiceEmail.subject,
          body: invoiceEmail.body,
          fromName: "Creator",
          replyTo: invoice.creator_email || session.user.email,
          pdfBase64: pdfBase64,
          invoiceNumber: invoice.invoice_number
        }
      });

      if (error) throw error;

      toast.success(`Invoice sent to ${invoice.brand_contact_email} with PDF attached`);
      setActiveTab("reminders");
      onStatusUpdate();
    } catch (error: any) {
      console.error('Error sending invoice:', error);
      toast.error(error.message || "Failed to send invoice");
    } finally {
      setIsSending(false);
    }
  };

  const sendReminderEmail = async (reminder: Reminder) => {
    // Check Gmail connection first
    if (!isGmailConnected) {
      setShowGmailPrompt(true);
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to send reminder");
        return;
      }

      if (!invoice.brand_contact_email) {
        toast.error("No contact email provided");
        return;
      }

      setSendingReminder(reminder.id);

      const pdfBase64 = generatePDFBase64();

      const { error } = await supabase.functions.invoke('send-invoice-email', {
        body: {
          invoiceId: invoice.id,
          toEmail: invoice.brand_contact_email,
          toName: invoice.brand_contact_name,
          subject: reminder.subject,
          body: reminder.body,
          fromName: "Creator",
          replyTo: invoice.creator_email || session.user.email,
          pdfBase64: pdfBase64,
          invoiceNumber: invoice.invoice_number
        }
      });

      if (error) throw error;

      // Update sent_at in database
      await supabase
        .from('invoice_reminders')
        .update({ sent_at: new Date().toISOString() })
        .eq('id', reminder.id);

      // Update local state
      setReminders(prev => prev.map(r => 
        r.id === reminder.id ? { ...r, sent_at: new Date().toISOString() } : r
      ));

      toast.success(`${reminder.reminder_type} reminder sent with invoice attached`);
    } catch (error: any) {
      console.error('Error sending reminder:', error);
      toast.error(error.message || "Failed to send reminder");
    } finally {
      setSendingReminder(null);
    }
  };

  const getReminderIcon = (type: string) => {
    switch (type) {
      case 'upcoming': return <Clock className="h-4 w-4 text-blue-500" />;
      case 'due': return <FileText className="h-4 w-4 text-yellow-500" />;
      case 'late': return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case 'escalation': return <AlertCircle className="h-4 w-4 text-red-500" />;
      default: return <Mail className="h-4 w-4" />;
    }
  };

  const getReminderBadge = (type: string) => {
    switch (type) {
      case 'upcoming': return <Badge variant="secondary" className="bg-blue-100 text-blue-700">3 days before</Badge>;
      case 'due': return <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">On due date</Badge>;
      case 'late': return <Badge variant="secondary" className="bg-orange-100 text-orange-700">7 days after</Badge>;
      case 'escalation': return <Badge variant="destructive">14+ days after</Badge>;
      default: return null;
    }
  };

  const getScheduledDate = (daysOffset: number): Date => {
    const dueDate = new Date(invoice.due_date);
    return addDays(dueDate, daysOffset);
  };

  const isReminderPast = (daysOffset: number): boolean => {
    const scheduledDate = getScheduledDate(daysOffset);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    scheduledDate.setHours(0, 0, 0, 0);
    return scheduledDate < today;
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

  const deliverables = Array.isArray(invoice.deliverables) ? invoice.deliverables : [];
  const isDraft = invoice.status === 'draft';
  const canEdit = isDraft && !readOnly;
  const canSend = isDraft && !readOnly;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Invoices
        </Button>
        <div className="flex items-center gap-2">
          {getStatusBadge(invoice.status)}
          {invoice.sent_at && (
            <span className="text-sm text-muted-foreground">
              Sent {format(new Date(invoice.sent_at), 'MMM d, yyyy')}
            </span>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="invoice">Invoice</TabsTrigger>
          <TabsTrigger value="email">Invoice Email</TabsTrigger>
          <TabsTrigger value="reminders">Reminders</TabsTrigger>
        </TabsList>

        {/* Invoice Preview */}
        <TabsContent value="invoice" className="space-y-4">
          <Card className="bg-card border-border">
            <CardContent className="pt-6">
              <div className="bg-white rounded-lg p-6 shadow-sm border">
                {/* Invoice Header */}
                <div className="flex justify-between items-start mb-8">
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">INVOICE</h1>
                    <p className="text-gray-500">{invoice.invoice_number}</p>
                  </div>
                  <Badge variant="outline" className="text-lg px-4 py-1">
                    {invoice.currency} {invoice.amount}
                  </Badge>
                </div>

                {/* From/To */}
                <div className="grid grid-cols-2 gap-8 mb-8">
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">From</p>
                    <p className="font-medium text-gray-900">Creator</p>
                    {invoice.creator_email && (
                      <p className="text-gray-600 text-sm">{invoice.creator_email}</p>
                    )}
                    {invoice.creator_phone && (
                      <p className="text-gray-600 text-sm">{invoice.creator_phone}</p>
                    )}
                    {invoice.creator_address && (
                      <p className="text-gray-500 text-sm whitespace-pre-line">{invoice.creator_address}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">To</p>
                    <p className="font-medium text-gray-900">{invoice.brand_name}</p>
                    <p className="text-gray-600">{invoice.brand_contact_name}</p>
                    <p className="text-gray-500 text-sm">{invoice.brand_contact_email}</p>
                  </div>
                </div>

                {/* Details */}
                <div className="flex gap-8 mb-8">
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Due Date</p>
                    <p className="font-medium">{format(new Date(invoice.due_date), 'MMM d, yyyy')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Payment Terms</p>
                    <p className="font-medium">{invoice.payment_terms}</p>
                  </div>
                </div>

                {/* Items Table */}
                {deliverables.length > 0 && (
                  <div className="border rounded-lg overflow-hidden mb-6">
                    <div className="bg-gray-50 px-4 py-2 grid grid-cols-12 gap-2 text-xs font-medium text-gray-500 uppercase">
                      <div className="col-span-6">Description</div>
                      <div className="col-span-2 text-center">Qty</div>
                      <div className="col-span-2 text-right">Rate</div>
                      <div className="col-span-2 text-right">Total</div>
                    </div>
                    {deliverables.map((item: any, index: number) => (
                      <div key={index} className="px-4 py-3 grid grid-cols-12 gap-2 border-t">
                        <div className="col-span-6 text-gray-900">{item.description}</div>
                        <div className="col-span-2 text-center text-gray-600">{item.quantity}</div>
                        <div className="col-span-2 text-right text-gray-600">
                          {invoice.currency === 'USD' ? '$' : invoice.currency}{item.rate}
                        </div>
                        <div className="col-span-2 text-right font-medium text-gray-900">
                          {invoice.currency === 'USD' ? '$' : invoice.currency}{item.quantity * item.rate}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Totals */}
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between text-xl font-bold border-t pt-2">
                      <span>Total</span>
                      <span>{invoice.currency === 'USD' ? '$' : invoice.currency}{invoice.amount}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Methods - Pay Now Buttons */}
                {invoice.payment_links && Object.keys(invoice.payment_links).length > 0 && (
                  <div className="mt-8 pt-6 border-t">
                    <PayNowButtons 
                      paymentLinks={invoice.payment_links}
                      amount={invoice.amount}
                      currency={invoice.currency}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={downloadPDF} variant="outline" className="flex-1">
              <Download className="h-4 w-4 mr-2" />
              Download PDF
            </Button>
            {canSend && (
              <Button 
                onClick={() => setActiveTab("email")}
                className="flex-1 bg-pink-500 hover:bg-pink-600"
              >
                Continue to Email
              </Button>
            )}
          </div>
        </TabsContent>

        {/* Invoice Email */}
        <TabsContent value="email" className="space-y-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Invoice Email
                  {invoice.sent_at && (
                    <Badge variant="secondary" className="ml-2 bg-green-100 text-green-700">
                      <Check className="h-3 w-3 mr-1" />
                      Sent {format(new Date(invoice.sent_at), 'MMM d, yyyy')}
                    </Badge>
                  )}
                </CardTitle>
                <div className="flex gap-2">
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingEmail(!editingEmail)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(`Subject: ${invoiceEmail.subject}\n\n${invoiceEmail.body}`, 'email')}
                  >
                    {copiedField === 'email' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {editingEmail ? (
                <>
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Input 
                      value={invoiceEmail.subject}
                      onChange={(e) => setInvoiceEmail({ ...invoiceEmail, subject: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Body</Label>
                    <Textarea 
                      value={invoiceEmail.body}
                      onChange={(e) => setInvoiceEmail({ ...invoiceEmail, body: e.target.value })}
                      rows={10}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setEditingEmail(false)} variant="outline">Cancel</Button>
                    <Button size="sm" onClick={saveEmail} disabled={isSavingEmail}>
                      {isSavingEmail ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Subject</p>
                    <p className="font-medium">{invoiceEmail.subject || <span className="text-muted-foreground italic">No subject set</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Body</p>
                    <div className="whitespace-pre-wrap text-sm text-muted-foreground bg-muted/50 rounded-lg p-4">
                      {invoiceEmail.body || <span className="italic">No email body set</span>}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
          
          {canSend && (
            <div className="flex gap-3">
              <Button
                onClick={sendInvoiceEmail}
                variant="outline"
                className="flex-1"
                disabled={isSending || !invoiceEmail.subject || !invoiceEmail.body}
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send Invoice
                  </>
                )}
              </Button>
              <Button
                onClick={() => setActiveTab("reminders")}
                className="flex-1 bg-pink-500 hover:bg-pink-600"
              >
                Continue
              </Button>
            </div>
          )}
        </TabsContent>

        {/* Reminders */}
        <TabsContent value="reminders" className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarClock className="h-4 w-4" />
            <span>{canEdit ? 'Payment reminders are auto-sent on scheduled dates. Edit or send manually as needed.' : 'Payment reminders and their sent status.'}</span>
          </div>

          {isLoadingReminders ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : reminders.length === 0 ? (
            <Card className="bg-card border-border">
              <CardContent className="py-8 text-center space-y-4">
                <p className="text-muted-foreground">No reminders configured for this invoice.</p>
                {canEdit && (
                  <Button 
                    onClick={handleCreateReminders} 
                    disabled={isCreatingReminders}
                    className="bg-pink-500 hover:bg-pink-600"
                  >
                    {isCreatingReminders ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <CalendarClock className="h-4 w-4 mr-2" />
                        Create Reminders
                      </>
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            reminders.map((reminder) => (
              <Card key={reminder.id} className={`bg-card border-border ${reminder.reminder_type === 'escalation' ? 'border-red-200' : ''}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getReminderIcon(reminder.reminder_type)}
                      <CardTitle className={`text-base capitalize ${reminder.reminder_type === 'escalation' ? 'text-red-600' : ''}`}>
                        {reminder.reminder_type === 'escalation' ? 'Final Escalation' : `${reminder.reminder_type} Reminder`}
                      </CardTitle>
                      {getReminderBadge(reminder.reminder_type)}
                      {reminder.sent_at ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-700">
                          <Check className="h-3 w-3 mr-1" />
                          Sent {format(new Date(reminder.sent_at), 'MMM d')}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          <CalendarClock className="h-3 w-3 mr-1" />
                          {isReminderPast(reminder.days_offset) ? 'Missed' : `Scheduled ${format(getScheduledDate(reminder.days_offset), 'MMM d')}`}
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingReminder(editingReminder === reminder.id ? null : reminder.id)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(`Subject: ${reminder.subject}\n\n${reminder.body}`, `reminder-${reminder.id}`)}
                      >
                        {copiedField === `reminder-${reminder.id}` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                      {canEdit && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              disabled={deletingReminder === reminder.id}
                            >
                              {deletingReminder === reminder.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Reminder?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this {reminder.reminder_type} reminder? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteReminder(reminder.id)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {editingReminder === reminder.id ? (
                    <>
                      <div className="space-y-2">
                        <Label>Schedule</Label>
                        <div className="flex items-center gap-2">
                          <Input 
                            type="number"
                            value={Math.abs(reminder.days_offset)}
                            onChange={(e) => {
                              const value = parseInt(e.target.value) || 0;
                              const isBeforeDue = reminder.reminder_type === 'upcoming';
                              setReminders(prev => prev.map(r => 
                                r.id === reminder.id ? { ...r, days_offset: isBeforeDue ? -value : value } : r
                              ));
                            }}
                            className="w-20"
                            min={0}
                            max={30}
                          />
                          <span className="text-sm text-muted-foreground">
                            days {reminder.days_offset <= 0 ? 'before' : 'after'} due date
                          </span>
                          <span className="text-sm text-muted-foreground ml-auto">
                            ({format(getScheduledDate(reminder.days_offset), 'MMM d, yyyy')})
                          </span>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Subject</Label>
                        <Input 
                          value={reminder.subject}
                          onChange={(e) => {
                            setReminders(prev => prev.map(r => 
                              r.id === reminder.id ? { ...r, subject: e.target.value } : r
                            ));
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Body</Label>
                        <Textarea 
                          value={reminder.body}
                          onChange={(e) => {
                            setReminders(prev => prev.map(r => 
                              r.id === reminder.id ? { ...r, body: e.target.value } : r
                            ));
                          }}
                          rows={6}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setEditingReminder(null)} variant="outline">Cancel</Button>
                        <Button size="sm" onClick={() => saveReminder(reminder)} disabled={isSavingReminder}>
                          {isSavingReminder ? 'Saving...' : 'Save Changes'}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Subject</p>
                        <p className={`font-medium text-sm ${reminder.reminder_type === 'escalation' ? 'text-red-600' : ''}`}>
                          {reminder.subject}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Body</p>
                        <div className={`whitespace-pre-wrap text-sm rounded-lg p-3 ${
                          reminder.reminder_type === 'escalation' 
                            ? 'text-red-700/80 bg-red-50' 
                            : 'text-muted-foreground bg-muted/50'
                        }`}>
                          {reminder.body}
                        </div>
                      </div>
                      {canSend && !reminder.sent_at && (
                        <Button
                          size="sm"
                          variant="outline"
                          className={`mt-3 ${reminder.reminder_type === 'escalation' ? 'border-red-300 text-red-600 hover:bg-red-50' : ''}`}
                          onClick={() => sendReminderEmail(reminder)}
                          disabled={sendingReminder === reminder.id}
                        >
                          {sendingReminder === reminder.id ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Scheduling...
                            </>
                          ) : (
                            <>
                              <CalendarClock className="h-4 w-4 mr-2" />
                              Schedule Reminder
                            </>
                          )}
                        </Button>
                      )}
                      {canSend && reminder.sent_at && (
                        <Button
                          size="sm"
                          variant="outline"
                          className={`mt-3 ${reminder.reminder_type === 'escalation' ? 'border-red-300 text-red-600 hover:bg-red-50' : ''}`}
                          onClick={() => sendReminderEmail(reminder)}
                          disabled={sendingReminder === reminder.id}
                        >
                          {sendingReminder === reminder.id ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Sending...
                            </>
                          ) : (
                            <>
                              <Send className="h-4 w-4 mr-2" />
                              Resend Reminder
                            </>
                          )}
                        </Button>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            ))
          )}

          {canSend && reminders.length > 0 && reminders.some(r => !r.sent_at) && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={sendingReminder !== null}
                  className="w-full bg-pink-500 hover:bg-pink-600"
                >
                  <CalendarClock className="h-4 w-4 mr-2" />
                  Schedule All Reminders
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Schedule All Reminders?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will schedule {reminders.filter(r => !r.sent_at).length} reminder{reminders.filter(r => !r.sent_at).length > 1 ? 's' : ''} to be sent automatically on their scheduled dates:
                    <ul className="mt-2 space-y-1">
                      {reminders.filter(r => !r.sent_at).map(r => (
                        <li key={r.id} className="text-sm">
                          • {r.reminder_type.charAt(0).toUpperCase() + r.reminder_type.slice(1)} - {format(getScheduledDate(r.days_offset), 'MMM d, yyyy')}
                        </li>
                      ))}
                    </ul>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      for (const reminder of reminders.filter(r => !r.sent_at)) {
                        await sendReminderEmail(reminder);
                      }
                    }}
                    className="bg-pink-500 hover:bg-pink-600"
                  >
                    Schedule All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </TabsContent>
      </Tabs>

      <GmailConnectionPrompt 
        open={showGmailPrompt} 
        onOpenChange={setShowGmailPrompt} 
      />
      
      {/* Upgrade Modal for free users */}
      <UpgradeModal
        open={showUpgradeModal}
        onOpenChange={setShowUpgradeModal}
        trigger={blockedAction || 'send_invoice'}
      />
    </div>
  );
}
