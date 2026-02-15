import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Download, Mail, Copy, Check, FileText, Clock, AlertTriangle, AlertCircle, Wand2, Loader2, Pencil, ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { PayNowButtons, formatPaymentLinksForPDF } from "./PayNowButtons";

interface InvoicePreviewProps {
  invoiceData: any;
  onSave: () => void;
  onBack: () => void;
}

export function InvoicePreview({ invoiceData, onSave, onBack }: InvoicePreviewProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("invoice");

  const { invoice, formData } = invoiceData;

  // Editable email state
  const [invoiceEmail, setInvoiceEmail] = useState(invoiceData.invoiceEmail);
  const [reminderSequence, setReminderSequence] = useState(invoiceData.reminderSequence || []);
  const [escalationMessage, setEscalationMessage] = useState(invoiceData.escalationMessage);

  // Edit mode states
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingReminder, setEditingReminder] = useState<number | null>(null);
  const [editingEscalation, setEditingEscalation] = useState(false);

  // Sending state
  const [isSending, setIsSending] = useState(false);
  const [sendingReminder, setSendingReminder] = useState<string | null>(null);
  const [sentReminders, setSentReminders] = useState<Record<string, boolean>>({});
  const [savedReminderIds, setSavedReminderIds] = useState<Record<string, string>>({});

  const copyToClipboard = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const generatePDFDocument = (): jsPDF => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    doc.setFontSize(24);
    doc.setTextColor(0, 0, 0);
    doc.text("INVOICE", pageWidth / 2, 25, { align: "center" });
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(invoice.invoiceNumber, pageWidth / 2, 33, { align: "center" });
    
    // From section
    let fromY = 50;
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text("FROM:", 20, fromY);
    fromY += 7;
    doc.setTextColor(60, 60, 60);
    doc.text(invoice.creatorName || "Creator", 20, fromY);
    if (formData.creatorEmail) {
      fromY += 5;
      doc.text(formData.creatorEmail, 20, fromY);
    }
    if (formData.creatorPhone) {
      fromY += 5;
      doc.text(formData.creatorPhone, 20, fromY);
    }
    if (formData.creatorAddress) {
      fromY += 5;
      const addressLines = doc.splitTextToSize(formData.creatorAddress, 70);
      addressLines.forEach((line: string) => {
        doc.text(line, 20, fromY);
        fromY += 5;
      });
    }
    
    // To section
    doc.setTextColor(0, 0, 0);
    doc.text("TO:", pageWidth - 80, 50);
    doc.setTextColor(60, 60, 60);
    doc.text(invoice.brandName, pageWidth - 80, 57);
    doc.text(invoice.brandContactName || "", pageWidth - 80, 64);
    doc.text(invoice.brandContactEmail, pageWidth - 80, 71);
    
    // Details
    const detailsY = Math.max(fromY + 10, 90);
    doc.setTextColor(0, 0, 0);
    doc.text(`Due Date: ${invoice.dueDate}`, 20, detailsY);
    doc.text(`Payment Terms: ${invoice.paymentTerms}`, 20, detailsY + 7);
    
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
    invoice.items?.forEach((item: any) => {
      doc.setTextColor(60, 60, 60);
      doc.text(item.description, 25, yPos);
      doc.text(String(item.quantity), 110, yPos);
      doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${item.rate}`, 130, yPos);
      doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${item.total || (item.quantity * item.rate)}`, 160, yPos);
      yPos += 10;
    });
    
    // Totals
    yPos += 10;
    doc.setDrawColor(200, 200, 200);
    doc.line(120, yPos - 5, pageWidth - 20, yPos - 5);
    
    doc.setTextColor(0, 0, 0);
    doc.text("Subtotal:", 130, yPos);
    doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.subtotal}`, 160, yPos);
    
    yPos += 10;
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text("TOTAL:", 130, yPos);
    doc.text(`${invoice.currency === 'USD' ? '$' : invoice.currency}${invoice.total}`, 160, yPos);
    
    // Payment Methods with clickable links
    if (formData.paymentLinks && Object.keys(formData.paymentLinks).length > 0) {
      yPos += 20;
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text("PAYMENT METHODS", 20, yPos);
      yPos += 7;
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      const paymentInfo = formatPaymentLinksForPDF(formData.paymentLinks);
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

  const sendInvoiceEmail = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to send invoice");
        return;
      }

      if (!invoice.brandContactEmail) {
        toast.error("No contact email provided");
        return;
      }

      setIsSending(true);

      // Generate PDF as base64
      const pdfBase64 = generatePDFBase64();

      const { data, error } = await supabase.functions.invoke('send-invoice-email', {
        body: {
          invoiceId: savedInvoiceId,
          toEmail: invoice.brandContactEmail,
          toName: invoice.brandContactName,
          subject: invoiceEmail.subject,
          body: invoiceEmail.body,
          fromName: invoice.creatorName,
          replyTo: formData.creatorEmail || session.user.email,
          pdfBase64: pdfBase64,
          invoiceNumber: invoice.invoiceNumber
        }
      });

      if (error) throw error;

      toast.success(`Invoice sent to ${invoice.brandContactEmail} with PDF attached`);
      setActiveTab("reminders");
    } catch (error: any) {
      console.error('Error sending invoice:', error);
      toast.error(error.message || "Failed to send invoice");
    } finally {
      setIsSending(false);
    }
  };

  const sendReminderEmail = async (reminderType: string, subject: string, body: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to send reminder");
        return;
      }

      if (!invoice.brandContactEmail) {
        toast.error("No contact email provided");
        return;
      }

      setSendingReminder(reminderType);

      // Generate PDF as base64
      const pdfBase64 = generatePDFBase64();

      const { data, error } = await supabase.functions.invoke('send-invoice-email', {
        body: {
          invoiceId: savedInvoiceId,
          toEmail: invoice.brandContactEmail,
          toName: invoice.brandContactName,
          subject: subject,
          body: body,
          fromName: invoice.creatorName,
          replyTo: formData.creatorEmail || session.user.email,
          pdfBase64: pdfBase64,
          invoiceNumber: invoice.invoiceNumber
        }
      });

      if (error) throw error;

      // Update sent_at in database if reminder was saved
      const reminderId = savedReminderIds[reminderType];
      if (reminderId) {
        await supabase
          .from('invoice_reminders')
          .update({ sent_at: new Date().toISOString() })
          .eq('id', reminderId);
      }

      setSentReminders(prev => ({ ...prev, [reminderType]: true }));
      toast.success(`${reminderType} reminder sent with invoice attached`);
    } catch (error: any) {
      console.error('Error sending reminder:', error);
      toast.error(error.message || "Failed to send reminder");
    } finally {
      setSendingReminder(null);
    }
  };

  const downloadPDF = () => {
    const doc = generatePDFDocument();
    doc.save(`${invoice.invoiceNumber}.pdf`);
    toast.success("Invoice PDF downloaded");
  };

  const saveInvoice = async () => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const insertData: any = {
        user_id: user.id,
        brand_name: invoice.brandName,
        brand_contact_email: invoice.brandContactEmail,
        brand_contact_name: invoice.brandContactName,
        invoice_number: invoice.invoiceNumber,
        amount: invoice.total,
        currency: invoice.currency,
        due_date: formData.dueDate,
        payment_terms: invoice.paymentTerms,
        deliverables: invoice.items,
        creator_email: formData.creatorEmail || null,
        creator_phone: formData.creatorPhone || null,
        creator_address: formData.creatorAddress || null,
        payment_links: formData.paymentLinks || {},
        invoice_email_subject: invoiceEmail.subject,
        invoice_email_body: invoiceEmail.body,
        notes: formData.notes,
        status: 'draft'
      };

      // Include brand_id if a campaign brand was selected
      if (formData.brandId) {
        insertData.brand_id = formData.brandId;
      }

      const { data, error } = await supabase.from('invoices').insert(insertData).select('id').single();

      if (error) throw error;

      const invoiceId = data.id;
      setSavedInvoiceId(invoiceId);

      // Save reminders to database
      const reminderInserts = [];
      const daysOffsetMap: Record<string, number> = {
        'upcoming': -3,
        'due': 0,
        'late': 7,
        'escalation': 14
      };

      for (const reminder of reminderSequence) {
        reminderInserts.push({
          invoice_id: invoiceId,
          reminder_type: reminder.type,
          subject: reminder.subject,
          body: reminder.body,
          days_offset: daysOffsetMap[reminder.type] || 0
        });
      }

      if (escalationMessage) {
        reminderInserts.push({
          invoice_id: invoiceId,
          reminder_type: 'escalation',
          subject: escalationMessage.subject,
          body: escalationMessage.body,
          days_offset: 14
        });
      }

      if (reminderInserts.length > 0) {
        const { data: reminderData, error: reminderError } = await supabase
          .from('invoice_reminders')
          .insert(reminderInserts)
          .select('id, reminder_type');

        if (!reminderError && reminderData) {
          const idMap: Record<string, string> = {};
          reminderData.forEach((r: any) => {
            idMap[r.reminder_type] = r.id;
          });
          setSavedReminderIds(idMap);
        }
      }

      setIsSaved(true);
      toast.success("Invoice saved! You can now send the email or download the PDF.");
    } catch (error: any) {
      console.error('Error saving invoice:', error);
      toast.error(error.message || "Failed to save invoice");
    } finally {
      setIsSaving(false);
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

  return (
    <div className="space-y-6">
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
                    <p className="text-gray-500">{invoice.invoiceNumber}</p>
                  </div>
                  <Badge variant="outline" className="text-lg px-4 py-1">
                    {invoice.currency} {invoice.total}
                  </Badge>
                </div>

                {/* From/To */}
                <div className="grid grid-cols-2 gap-8 mb-8">
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">From</p>
                    <p className="font-medium text-gray-900">{invoice.creatorName}</p>
                    {formData.creatorEmail && (
                      <p className="text-gray-600 text-sm">{formData.creatorEmail}</p>
                    )}
                    {formData.creatorPhone && (
                      <p className="text-gray-600 text-sm">{formData.creatorPhone}</p>
                    )}
                    {formData.creatorAddress && (
                      <p className="text-gray-500 text-sm whitespace-pre-line">{formData.creatorAddress}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">To</p>
                    <p className="font-medium text-gray-900">{invoice.brandName}</p>
                    <p className="text-gray-600">{invoice.brandContactName}</p>
                    <p className="text-gray-500 text-sm">{invoice.brandContactEmail}</p>
                  </div>
                </div>

                {/* Details */}
                <div className="flex gap-8 mb-8">
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Due Date</p>
                    <p className="font-medium">{invoice.dueDate}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase mb-1">Payment Terms</p>
                    <p className="font-medium">{invoice.paymentTerms}</p>
                  </div>
                </div>

                {/* Items Table */}
                <div className="border rounded-lg overflow-hidden mb-6">
                  <div className="bg-gray-50 px-4 py-2 grid grid-cols-12 gap-2 text-xs font-medium text-gray-500 uppercase">
                    <div className="col-span-6">Description</div>
                    <div className="col-span-2 text-center">Qty</div>
                    <div className="col-span-2 text-right">Rate</div>
                    <div className="col-span-2 text-right">Total</div>
                  </div>
                  {invoice.items?.map((item: any, index: number) => (
                    <div key={index} className="px-4 py-3 grid grid-cols-12 gap-2 border-t">
                      <div className="col-span-6 text-gray-900">{item.description}</div>
                      <div className="col-span-2 text-center text-gray-600">{item.quantity}</div>
                      <div className="col-span-2 text-right text-gray-600">
                        {invoice.currency === 'USD' ? '$' : invoice.currency}{item.rate}
                      </div>
                      <div className="col-span-2 text-right font-medium text-gray-900">
                        {invoice.currency === 'USD' ? '$' : invoice.currency}{item.total || (item.quantity * item.rate)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span>{invoice.currency === 'USD' ? '$' : invoice.currency}{invoice.subtotal}</span>
                    </div>
                    <div className="flex justify-between text-xl font-bold border-t pt-2">
                      <span>Total</span>
                      <span>{invoice.currency === 'USD' ? '$' : invoice.currency}{invoice.total}</span>
                    </div>
                  </div>
                </div>

                {/* Payment Methods - Pay Now Buttons */}
                {formData.paymentLinks && Object.keys(formData.paymentLinks).length > 0 && (
                  <div className="mt-8 pt-6 border-t">
                    <PayNowButtons 
                      paymentLinks={formData.paymentLinks}
                      amount={invoice.total}
                      currency={invoice.currency}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={onBack} variant="ghost">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Invoices
            </Button>
            <Button onClick={downloadPDF} variant="outline" className="flex-1">
              <Download className="h-4 w-4 mr-2" />
              Download PDF
            </Button>
            <Button 
              onClick={saveInvoice} 
              variant="outline"
              className="flex-1"
              disabled={isSaving || isSaved}
            >
              {isSaving ? "Saving..." : isSaved ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Saved
                </>
              ) : "Save Draft"}
            </Button>
            <Button 
              onClick={async () => {
                await saveInvoice();
                setActiveTab("email");
              }}
              className="flex-1 bg-pink-500 hover:bg-pink-600"
              disabled={isSaving}
            >
              {isSaving ? "Saving..." : "Continue"}
            </Button>
          </div>
        </TabsContent>

        {/* Invoice Email */}
        <TabsContent value="email" className="space-y-4">
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">Invoice Email</CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingEmail(!editingEmail)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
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
                  <Button size="sm" onClick={() => setEditingEmail(false)}>Done Editing</Button>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Subject</p>
                    <p className="font-medium">{invoiceEmail.subject}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Body</p>
                    <div className="whitespace-pre-wrap text-sm text-muted-foreground bg-muted/50 rounded-lg p-4">
                      {invoiceEmail.body}
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
          
          <div className="flex gap-3">
            <Button
              onClick={sendInvoiceEmail}
              variant="outline"
              className="flex-1"
              disabled={isSending || !isSaved}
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
        </TabsContent>

        {/* Reminders */}
        <TabsContent value="reminders" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            AI-generated payment reminders with escalating urgency. Edit or regenerate as needed.
          </p>

          {reminderSequence?.map((reminder: any, index: number) => (
            <Card key={index} className="bg-card border-border">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getReminderIcon(reminder.type)}
                    <CardTitle className="text-base capitalize">{reminder.type} Reminder</CardTitle>
                    {getReminderBadge(reminder.type)}
                    {sentReminders[reminder.type] && (
                      <Badge variant="secondary" className="bg-green-100 text-green-700">
                        <Check className="h-3 w-3 mr-1" />
                        Sent
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingReminder(editingReminder === index ? null : index)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(`Subject: ${reminder.subject}\n\n${reminder.body}`, `reminder-${index}`)}
                    >
                      {copiedField === `reminder-${index}` ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {editingReminder === index ? (
                  <>
                    <div className="space-y-2">
                      <Label>Subject</Label>
                      <Input 
                        value={reminder.subject}
                        onChange={(e) => {
                          const updated = [...reminderSequence];
                          updated[index] = { ...updated[index], subject: e.target.value };
                          setReminderSequence(updated);
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Body</Label>
                      <Textarea 
                        value={reminder.body}
                        onChange={(e) => {
                          const updated = [...reminderSequence];
                          updated[index] = { ...updated[index], body: e.target.value };
                          setReminderSequence(updated);
                        }}
                        rows={6}
                      />
                    </div>
                    <Button size="sm" onClick={() => setEditingReminder(null)}>Done Editing</Button>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Subject</p>
                      <p className="font-medium text-sm">{reminder.subject}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Body</p>
                      <div className="whitespace-pre-wrap text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                        {reminder.body}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => sendReminderEmail(reminder.type, reminder.subject, reminder.body)}
                      disabled={sendingReminder === reminder.type || !isSaved}
                    >
                      {sendingReminder === reminder.type ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 mr-2" />
                          Send Reminder
                        </>
                      )}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Escalation */}
          {escalationMessage && (
            <Card className="bg-card border-border border-red-200">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getReminderIcon('escalation')}
                    <CardTitle className="text-base text-red-600">Final Escalation</CardTitle>
                    {getReminderBadge('escalation')}
                    {sentReminders['escalation'] && (
                      <Badge variant="secondary" className="bg-green-100 text-green-700">
                        <Check className="h-3 w-3 mr-1" />
                        Sent
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingEscalation(!editingEscalation)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(`Subject: ${escalationMessage.subject}\n\n${escalationMessage.body}`, 'escalation')}
                    >
                      {copiedField === 'escalation' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {editingEscalation ? (
                  <>
                    <div className="space-y-2">
                      <Label>Subject</Label>
                      <Input 
                        value={escalationMessage.subject}
                        onChange={(e) => setEscalationMessage({ ...escalationMessage, subject: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Body</Label>
                      <Textarea 
                        value={escalationMessage.body}
                        onChange={(e) => setEscalationMessage({ ...escalationMessage, body: e.target.value })}
                        rows={6}
                      />
                    </div>
                    <Button size="sm" onClick={() => setEditingEscalation(false)}>Done Editing</Button>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Subject</p>
                      <p className="font-medium text-sm text-red-600">{escalationMessage.subject}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Body</p>
                      <div className="whitespace-pre-wrap text-sm text-red-700/80 bg-red-50 rounded-lg p-3">
                        {escalationMessage.body}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 border-red-300 text-red-600 hover:bg-red-50"
                      onClick={() => sendReminderEmail('escalation', escalationMessage.subject, escalationMessage.body)}
                      disabled={sendingReminder === 'escalation' || !isSaved}
                    >
                      {sendingReminder === 'escalation' ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 mr-2" />
                          Send Escalation
                        </>
                      )}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
