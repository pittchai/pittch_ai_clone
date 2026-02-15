import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Wand2, Loader2, DollarSign, Wallet, Building, CreditCard, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PaymentMethodInput } from "./PaymentMethodInput";

interface Deliverable {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

interface PaymentLinks {
  paypal: string;
  venmo: string;
  cashapp: string;
  zelle: string;
  wise: string;
  revolut: string;
  stripe: string;
}

interface CampaignBrand {
  id: string;
  name: string;
  decision_maker_name: string | null;
  decision_maker_email: string | null;
  campaign_id: string;
  campaign_name: string;
}

interface InvoiceFormProps {
  creatorName: string;
  onInvoiceGenerated: (data: any) => void;
}

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'];
const PAYMENT_TERMS = ['Due on Receipt', 'Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60'];

export function InvoiceForm({ creatorName, onInvoiceGenerated }: InvoiceFormProps) {
  // Creator details
  const [creatorEmail, setCreatorEmail] = useState("");
  const [creatorPhone, setCreatorPhone] = useState("");
  const [creatorAddress, setCreatorAddress] = useState("");

  // Campaign brands
  const [campaignBrands, setCampaignBrands] = useState<CampaignBrand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>("");

  // Payment links - only one method allowed
  const [paymentLinks, setPaymentLinks] = useState<PaymentLinks>({
    paypal: "",
    venmo: "",
    cashapp: "",
    zelle: "",
    wise: "",
    revolut: "",
    stripe: ""
  });
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);

  // Brand details
  const [brandName, setBrandName] = useState("");
  const [brandContactEmail, setBrandContactEmail] = useState("");
  const [brandContactName, setBrandContactName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [paymentTerms, setPaymentTerms] = useState("Net 30");
  const [dueDate, setDueDate] = useState("");
  const [contractNotes, setContractNotes] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [deliverables, setDeliverables] = useState<Deliverable[]>([
    { id: crypto.randomUUID(), description: "", quantity: 1, rate: 0 }
  ]);

  // Pre-fill creator email from profile and fetch brands from deals with unlocked emails
  useEffect(() => {
    const fetchInitialData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        setCreatorEmail(user.email);
      }

      if (user) {
        // Fetch user's deals, unlocked emails, campaigns, and brands in parallel
        const [dealsResult, unlockedResult, campaignsResult] = await Promise.all([
          supabase.from('deals').select('brand_id, brand_name').eq('user_id', user.id),
          supabase.from('unlocked_emails').select('email, brand_name').eq('user_id', user.id),
          supabase.from('campaigns').select('id, name').eq('user_id', user.id)
        ]);

        const deals = dealsResult.data;
        const unlockedEmails = unlockedResult.data;
        const campaigns = campaignsResult.data;

        if (campaigns && campaigns.length > 0) {
          const campaignIds = campaigns.map(c => c.id);
          const { data: brands } = await supabase
            .from('brands')
            .select('id, name, decision_maker_name, decision_maker_email, campaign_id')
            .in('campaign_id', campaignIds);

          if (brands) {
            // Create sets for efficient lookups
            const dealBrandIds = new Set(deals?.map(d => d.brand_id).filter(Boolean));
            const dealBrandNames = new Set(deals?.map(d => d.brand_name?.toLowerCase()).filter(Boolean));
            const unlockedEmailSet = new Set(unlockedEmails?.map(u => u.email?.toLowerCase()).filter(Boolean));

            // Filter brands: must be in a deal AND have unlocked email
            const filteredBrands = brands.filter(brand => {
              const isInDeal = dealBrandIds.has(brand.id) || 
                              dealBrandNames.has(brand.name?.toLowerCase());
              const isUnlocked = brand.decision_maker_email && 
                                unlockedEmailSet.has(brand.decision_maker_email.toLowerCase());
              return isInDeal && isUnlocked;
            });

            const brandsWithCampaign = filteredBrands.map(brand => ({
              ...brand,
              campaign_name: campaigns.find(c => c.id === brand.campaign_id)?.name || ''
            }));
            setCampaignBrands(brandsWithCampaign);
          }
        }
      }
    };
    fetchInitialData();
  }, []);

  const handleBrandSelect = (brandId: string) => {
    setSelectedBrandId(brandId);
    if (brandId) {
      const brand = campaignBrands.find(b => b.id === brandId);
      if (brand) {
        setBrandName(brand.name);
        setBrandContactName(brand.decision_maker_name || '');
        setBrandContactEmail(brand.decision_maker_email || '');
      }
    }
  };

  const addDeliverable = () => {
    setDeliverables([...deliverables, { 
      id: crypto.randomUUID(), 
      description: "", 
      quantity: 1, 
      rate: 0 
    }]);
  };

  const removeDeliverable = (id: string) => {
    if (deliverables.length > 1) {
      setDeliverables(deliverables.filter(d => d.id !== id));
    }
  };

  const updateDeliverable = (id: string, field: keyof Deliverable, value: string | number) => {
    setDeliverables(deliverables.map(d => 
      d.id === id ? { ...d, [field]: value } : d
    ));
  };

  const calculateTotal = () => {
    return deliverables.reduce((sum, d) => sum + (d.quantity * d.rate), 0);
  };

  const getActivePaymentLinks = () => {
    const links: Record<string, string> = {};
    if (selectedPaymentMethod && paymentLinks[selectedPaymentMethod as keyof PaymentLinks]) {
      links[selectedPaymentMethod] = paymentLinks[selectedPaymentMethod as keyof PaymentLinks];
    }
    return links;
  };

  const handlePaymentMethodSelect = (method: string) => {
    setSelectedPaymentMethod(prev => prev === method ? null : method);
  };

  const handleGenerate = async () => {
    if (!brandName || !brandContactEmail || !dueDate) {
      toast.error("Please fill in brand name, email, and due date");
      return;
    }

    if (deliverables.some(d => !d.description || d.rate <= 0)) {
      toast.error("Please complete all deliverable details");
      return;
    }

    setIsGenerating(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to generate invoices");
        return;
      }

      const activePaymentLinks = getActivePaymentLinks();

      const response = await supabase.functions.invoke('generate-invoice', {
        body: {
          brandName,
          brandContactEmail,
          brandContactName,
          deliverables: deliverables.map(d => ({
            description: d.description,
            quantity: d.quantity,
            rate: d.rate
          })),
          paymentTerms,
          dueDate,
          creatorName,
          creatorEmail,
          creatorPhone,
          creatorAddress,
          paymentLinks: activePaymentLinks,
          currency
        }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      onInvoiceGenerated({
        ...response.data,
        formData: {
          brandName,
          brandContactEmail,
          brandContactName,
          brandId: selectedBrandId || null,
          currency,
          paymentTerms,
          dueDate,
          deliverables,
          creatorEmail,
          creatorPhone,
          creatorAddress,
          paymentLinks: activePaymentLinks,
          notes: contractNotes
        }
      });

      toast.success("Invoice generated successfully!");

    } catch (error: any) {
      console.error('Error generating invoice:', error);
      toast.error(error.message || "Failed to generate invoice");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Your Details */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Your Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Your Name</Label>
              <Input 
                value={creatorName}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="space-y-2">
              <Label>Your Email</Label>
              <Input 
                type="email"
                placeholder="your@email.com"
                value={creatorEmail}
                onChange={(e) => setCreatorEmail(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input 
                type="tel"
                placeholder="+1 (555) 123-4567"
                value={creatorPhone}
                onChange={(e) => setCreatorPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Address</Label>
            <Textarea 
              placeholder="123 Main St, City, State, ZIP"
              value={creatorAddress}
              onChange={(e) => setCreatorAddress(e.target.value)}
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      {/* Payment Methods */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Payment Method</CardTitle>
          <p className="text-sm text-muted-foreground">Select one payment method for this invoice</p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* PayPal */}
          <PaymentMethodInput
            name="paypal"
            label="PayPal"
            placeholder="https://paypal.me/yourname"
            value={paymentLinks.paypal}
            enabled={selectedPaymentMethod === 'paypal'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, paypal: v })}
            onEnabledChange={() => handlePaymentMethodSelect('paypal')}
            icon={<DollarSign className="h-4 w-4 text-[#0070BA]" />}
            helperSteps={[
              "Go to paypal.me and sign in",
              "Click 'Create your PayPal.me link'",
              "Choose your custom URL (e.g., paypal.me/yourname)",
              "You can add an amount: paypal.me/yourname/150"
            ]}
            helperLink="https://www.paypal.com/paypalme/"
            helperLinkText="Create PayPal.me link"
          />

          {/* Venmo */}
          <PaymentMethodInput
            name="venmo"
            label="Venmo"
            placeholder="https://venmo.com/u/yourname"
            value={paymentLinks.venmo}
            enabled={selectedPaymentMethod === 'venmo'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, venmo: v })}
            onEnabledChange={() => handlePaymentMethodSelect('venmo')}
            icon={<Wallet className="h-4 w-4 text-[#008CFF]" />}
            helperSteps={[
              "Open Venmo app and go to Settings",
              "Tap on 'Profile' to see your username",
              "Your link is: venmo.com/u/username",
              "Or share directly from the app's QR code"
            ]}
            helperLink="https://help.venmo.com"
            helperLinkText="Venmo Help Center"
          />

          {/* Cash App */}
          <PaymentMethodInput
            name="cashapp"
            label="Cash App"
            placeholder="https://cash.app/$yourcashtag"
            value={paymentLinks.cashapp}
            enabled={selectedPaymentMethod === 'cashapp'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, cashapp: v })}
            onEnabledChange={() => handlePaymentMethodSelect('cashapp')}
            icon={<DollarSign className="h-4 w-4 text-[#00D632]" />}
            helperSteps={[
              "Open Cash App and tap your profile icon",
              "Your $Cashtag is shown on your profile",
              "Your link is: cash.app/$yourcashtag",
              "Example: cash.app/$CreatorName"
            ]}
            helperLink="https://cash.app/"
            helperLinkText="Cash App website"
          />

          {/* Zelle */}
          <PaymentMethodInput
            name="zelle"
            label="Zelle"
            placeholder="email@example.com or phone number"
            value={paymentLinks.zelle}
            enabled={selectedPaymentMethod === 'zelle'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, zelle: v })}
            onEnabledChange={() => handlePaymentMethodSelect('zelle')}
            icon={<Building className="h-4 w-4 text-[#6D1ED4]" />}
            note="Note: Zelle doesn't support direct payment links. Recipients will need to send to your email/phone manually."
            helperSteps={[
              "Zelle uses email or phone - no direct link",
              "Provide the email/phone registered with your bank",
              "Recipients search for you in their Zelle app",
              "Payment goes directly to your bank account"
            ]}
            helperLink="https://www.zellepay.com/"
            helperLinkText="Learn about Zelle"
          />

          {/* Wise */}
          <PaymentMethodInput
            name="wise"
            label="Wise"
            placeholder="https://wise.com/pay/me/yourname"
            value={paymentLinks.wise}
            enabled={selectedPaymentMethod === 'wise'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, wise: v })}
            onEnabledChange={() => handlePaymentMethodSelect('wise')}
            icon={<Send className="h-4 w-4 text-[#9FE870]" />}
            helperSteps={[
              "Log in to Wise and go to Account",
              "Find 'Request payment' or 'Wise.com/pay' link",
              "Create your personalized payment link",
              "Great for international payments!"
            ]}
            helperLink="https://wise.com/"
            helperLinkText="Set up Wise"
          />

          {/* Revolut */}
          <PaymentMethodInput
            name="revolut"
            label="Revolut"
            placeholder="https://revolut.me/yourname"
            value={paymentLinks.revolut}
            enabled={selectedPaymentMethod === 'revolut'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, revolut: v })}
            onEnabledChange={() => handlePaymentMethodSelect('revolut')}
            icon={<Building className="h-4 w-4 text-[#0075EB]" />}
            helperSteps={[
              "Open Revolut app and go to 'Hub'",
              "Tap on 'Payments' then 'Payment link'",
              "Create your Revolut.me link",
              "Great for European payments!"
            ]}
            helperLink="https://www.revolut.com/revolut-me/"
            helperLinkText="Create Revolut.me link"
          />

          {/* Stripe */}
          <PaymentMethodInput
            name="stripe"
            label="Stripe Payment Link"
            placeholder="https://buy.stripe.com/your-link"
            value={paymentLinks.stripe}
            enabled={selectedPaymentMethod === 'stripe'}
            onValueChange={(v) => setPaymentLinks({ ...paymentLinks, stripe: v })}
            onEnabledChange={() => handlePaymentMethodSelect('stripe')}
            icon={<CreditCard className="h-4 w-4 text-[#635BFF]" />}
            helperSteps={[
              "Log in to Stripe Dashboard",
              "Go to 'Payment Links' in the sidebar",
              "Click 'Create payment link'",
              "Set your product/amount and copy the link"
            ]}
            helperLink="https://dashboard.stripe.com/payment-links"
            helperLinkText="Create Stripe Payment Link"
          />
        </CardContent>
      </Card>

      {/* Brand Details */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Brand Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Brand selector - only shows unlocked brands from deals */}
          <div className="space-y-2">
            <Label>Select from your deals (optional)</Label>
            {campaignBrands.length > 0 ? (
              <>
                <Select value={selectedBrandId} onValueChange={handleBrandSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a brand from your deals..." />
                  </SelectTrigger>
                  <SelectContent>
                    {campaignBrands.map(brand => (
                      <SelectItem key={brand.id} value={brand.id}>
                        <div className="flex flex-col">
                          <span>{brand.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {brand.decision_maker_email} • {brand.campaign_name}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Only showing unlocked brands from your deals
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground p-3 bg-muted rounded-lg">
                No unlocked brands in your deals yet. Add brands to your deals and unlock their emails to select them here.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Brand/Company Name *</Label>
              <Input 
                placeholder="e.g., Nike, Glossier"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Contact Name</Label>
              <Input 
                placeholder="e.g., Sarah Johnson"
                value={brandContactName}
                onChange={(e) => setBrandContactName(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Contact Email *</Label>
            <Input 
              type="email"
              placeholder="e.g., sarah@brand.com"
              value={brandContactEmail}
              onChange={(e) => setBrandContactEmail(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Deliverables */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Deliverables</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {deliverables.map((deliverable, index) => (
            <div key={deliverable.id} className="flex gap-3 items-start">
              <div className="flex-1 space-y-2">
                <Label className="text-xs text-muted-foreground">Description</Label>
                <Input 
                  placeholder="e.g., UGC Video (60 sec)"
                  value={deliverable.description}
                  onChange={(e) => updateDeliverable(deliverable.id, 'description', e.target.value)}
                />
              </div>
              <div className="w-20 space-y-2">
                <Label className="text-xs text-muted-foreground">Qty</Label>
                <Input 
                  type="number"
                  min="1"
                  value={deliverable.quantity}
                  onChange={(e) => updateDeliverable(deliverable.id, 'quantity', parseInt(e.target.value) || 1)}
                />
              </div>
              <div className="w-28 space-y-2">
                <Label className="text-xs text-muted-foreground">Rate</Label>
                <Input 
                  type="number"
                  min="0"
                  placeholder="0"
                  value={deliverable.rate || ''}
                  onChange={(e) => updateDeliverable(deliverable.id, 'rate', parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="w-24 space-y-2">
                <Label className="text-xs text-muted-foreground">Total</Label>
                <div className="h-10 flex items-center text-sm font-medium">
                  {currency === 'USD' ? '$' : currency} {(deliverable.quantity * deliverable.rate).toFixed(2)}
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                className="mt-6"
                onClick={() => removeDeliverable(deliverable.id)}
                disabled={deliverables.length === 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          
          <Button variant="outline" size="sm" onClick={addDeliverable}>
            <Plus className="h-4 w-4 mr-2" />
            Add Deliverable
          </Button>

          <div className="pt-4 border-t border-border flex justify-between items-center">
            <span className="font-medium">Subtotal</span>
            <span className="text-xl font-bold">
              {currency === 'USD' ? '$' : currency} {calculateTotal().toFixed(2)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Payment Terms */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Payment Terms</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payment Terms</Label>
              <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_TERMS.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Due Date *</Label>
              <Input 
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Contract/Additional Notes</Label>
            <Textarea 
              placeholder="Any specific payment terms from your contract..."
              value={contractNotes}
              onChange={(e) => setContractNotes(e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Generate Button */}
      <Button 
        size="lg" 
        className="w-full bg-primary hover:bg-primary/90 text-white"
        onClick={handleGenerate}
        disabled={isGenerating}
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-5 w-5 mr-2 animate-spin" />
            Generating Invoice...
          </>
        ) : (
          <>
            Generate Invoice + Reminders
          </>
        )}
      </Button>
    </div>
  );
}
