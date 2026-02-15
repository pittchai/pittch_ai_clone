import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Zap } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";

interface SubscriptionGateProps {
  children: ReactNode;
  requirePaid?: boolean;
}

const SubscriptionGate = ({ children, requirePaid = false }: SubscriptionGateProps) => {
  const { isFreeUser, isPaid, loading } = useSubscription();
  const navigate = useNavigate();

  if (loading) {
    return <div className="flex items-center justify-center p-12">Loading...</div>;
  }

  const hasAccess = requirePaid ? isPaid : (isPaid || isFreeUser);

  if (!hasAccess) {
    return (
      <Card className="p-12 text-center bg-card/50 backdrop-blur border-primary/20">
        <Lock className="h-16 w-16 text-primary mx-auto mb-6" />
        <h2 className="text-3xl font-bold mb-4">Upgrade Your Plan</h2>
        <p className="text-muted-foreground mb-6 max-w-md mx-auto">
          This feature requires a paid plan. Choose Growth ($39/mo) or Pro ($99/mo) to unlock campaigns and automated outreach.
        </p>
        <Button 
          size="lg"
          className="bg-gradient-primary shadow-glow-primary"
          onClick={() => navigate('/subscription')}
        >
          <Zap className="h-5 w-5 mr-2" />
          View Plans
        </Button>
      </Card>
    );
  }

  return <>{children}</>;
};

export default SubscriptionGate;
