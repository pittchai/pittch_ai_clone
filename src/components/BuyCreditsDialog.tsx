import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Zap, Check, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface BuyCreditsDialogProps {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const creditPacks = [
  { credits: 100, price: 3, popular: false },
  { credits: 200, price: 5, popular: true },
  { credits: 500, price: 10, popular: false },
];

const BuyCreditsDialog = ({ trigger, open, onOpenChange }: BuyCreditsDialogProps) => {
  const [loading, setLoading] = useState<number | null>(null);

  const handlePurchase = async (credits: number) => {
    setLoading(credits);
    try {
      const { data, error } = await supabase.functions.invoke('purchase-credits', {
        body: { credits }
      });

      if (error) throw error;

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (error: any) {
      console.error('Error purchasing credits:', error);
      toast.error(error.message || 'Failed to start checkout');
    } finally {
      setLoading(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Buy AI Credits
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-3 mt-4">
          <p className="text-sm text-gray-600">
            Purchase additional AI credits to continue using AI features like lead finding, pitch generation, and more.
          </p>
          
          {creditPacks.map((pack) => (
            <Card 
              key={pack.credits}
              className={`p-4 cursor-pointer transition-all hover:shadow-md ${
                pack.popular ? 'border-purple-300 ring-1 ring-purple-200' : 'border-gray-200'
              }`}
              onClick={() => !loading && handlePurchase(pack.credits)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${pack.popular ? 'bg-purple-100' : 'bg-gray-100'}`}>
                    <Zap className={`h-5 w-5 ${pack.popular ? 'text-purple-500' : 'text-gray-500'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900">{pack.credits} Credits</span>
                      {pack.popular && (
                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-medium">
                          Best Value
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-gray-500">
                      ${(pack.price / pack.credits * 100).toFixed(1)}¢ per credit
                    </span>
                  </div>
                </div>
                <Button 
                  size="sm" 
                  className={`rounded-full ${pack.popular ? 'bg-purple-600 hover:bg-purple-700' : 'bg-gray-900 hover:bg-gray-800'}`}
                  disabled={loading !== null}
                >
                  {loading === pack.credits ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    `$${pack.price}`
                  )}
                </Button>
              </div>
            </Card>
          ))}
          
          <p className="text-xs text-gray-500 text-center mt-4">
            Credits are added instantly after purchase. Secure payment via Stripe.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BuyCreditsDialog;
