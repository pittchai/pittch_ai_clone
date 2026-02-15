import { Button } from "@/components/ui/button";
import { ExternalLink, DollarSign, CreditCard, Wallet, Building, Send } from "lucide-react";

interface PaymentLinks {
  paypal?: string;
  venmo?: string;
  cashapp?: string;
  zelle?: string;
  wise?: string;
  revolut?: string;
  stripe?: string;
}

interface PayNowButtonsProps {
  paymentLinks: PaymentLinks;
  amount?: number;
  currency?: string;
}

const PAYMENT_METHODS = [
  { 
    key: 'paypal', 
    label: 'PayPal', 
    color: 'bg-[#0070BA] hover:bg-[#005ea6]',
    icon: <DollarSign className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'venmo', 
    label: 'Venmo', 
    color: 'bg-[#008CFF] hover:bg-[#007acc]',
    icon: <Wallet className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'cashapp', 
    label: 'Cash App', 
    color: 'bg-[#00D632] hover:bg-[#00b82b]',
    icon: <DollarSign className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'wise', 
    label: 'Wise', 
    color: 'bg-[#9FE870] hover:bg-[#8cd85f] text-gray-900',
    icon: <Send className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'revolut', 
    label: 'Revolut', 
    color: 'bg-[#0075EB] hover:bg-[#0060c0]',
    icon: <Building className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'stripe', 
    label: 'Pay with Card', 
    color: 'bg-[#635BFF] hover:bg-[#524ddb]',
    icon: <CreditCard className="h-4 w-4" />,
    isLink: true
  },
  { 
    key: 'zelle', 
    label: 'Zelle', 
    color: 'bg-[#6D1ED4] hover:bg-[#5a18b0]',
    icon: <Building className="h-4 w-4" />,
    isLink: false // Zelle doesn't support direct payment links
  },
];

export function PayNowButtons({ paymentLinks, amount, currency = 'USD' }: PayNowButtonsProps) {
  if (!paymentLinks || Object.keys(paymentLinks).length === 0) {
    return null;
  }

  const activePaymentMethods = PAYMENT_METHODS.filter(
    method => paymentLinks[method.key as keyof PaymentLinks]
  );

  if (activePaymentMethods.length === 0) {
    return null;
  }

  const handlePayClick = (link: string) => {
    // Ensure the link has a protocol
    let url = link;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500 uppercase font-medium">Pay Now</p>
      <div className="flex flex-wrap gap-2">
        {activePaymentMethods.map(method => {
          const link = paymentLinks[method.key as keyof PaymentLinks];
          if (!link) return null;

          if (method.isLink) {
            return (
              <Button
                key={method.key}
                onClick={() => handlePayClick(link)}
                className={`${method.color} text-white gap-2`}
                size="sm"
              >
                {method.icon}
                {method.label}
                <ExternalLink className="h-3 w-3" />
              </Button>
            );
          } else {
            // For Zelle (no direct link support)
            return (
              <div key={method.key} className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-md text-sm">
                {method.icon}
                <span className="font-medium">{method.label}:</span>
                <span className="text-muted-foreground">{link}</span>
              </div>
            );
          }
        })}
      </div>
    </div>
  );
}

// Helper function to format payment links for PDF
export function formatPaymentLinksForPDF(links: PaymentLinks): { label: string; value: string; isLink: boolean }[] {
  const result: { label: string; value: string; isLink: boolean }[] = [];
  
  if (links.paypal) result.push({ label: 'PayPal', value: links.paypal, isLink: true });
  if (links.venmo) result.push({ label: 'Venmo', value: links.venmo, isLink: true });
  if (links.cashapp) result.push({ label: 'Cash App', value: links.cashapp, isLink: true });
  if (links.wise) result.push({ label: 'Wise', value: links.wise, isLink: true });
  if (links.revolut) result.push({ label: 'Revolut', value: links.revolut, isLink: true });
  if (links.stripe) result.push({ label: 'Card Payment', value: links.stripe, isLink: true });
  if (links.zelle) result.push({ label: 'Zelle', value: links.zelle, isLink: false });
  
  return result;
}
