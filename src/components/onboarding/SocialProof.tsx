import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, Clock, TrendingUp, ArrowRight } from "lucide-react";

const proofItems = [
  {
    icon: Zap,
    stat: "20x",
    text: "Creators using Pittch send 20x more pitches per week",
  },
  {
    icon: Clock,
    stat: "7 days",
    text: "Most creators get their first reply in under 7 days",
  },
  {
    icon: TrendingUp,
    stat: "3X",
    text: "Creators who used Pittch earned 3X more!",
  },
];

interface SocialProofProps {
  onContinue?: () => void;
}

export const SocialProof = ({ onContinue }: SocialProofProps) => {
  // If no onContinue provided, render as footer (legacy mode)
  const isStep = !!onContinue;

  return (
    <div className={`w-full max-w-lg mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300 ${isStep ? 'text-center' : ''}`}>
      {isStep && (
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8">
          Join thousands of successful creators
        </h2>
      )}
      <div className="space-y-4">
        {proofItems.map((item, index) => (
          <Card
            key={index}
            className="p-5 border border-border bg-card animate-in fade-in slide-in-from-left-4"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <item.icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <span className="text-2xl font-bold text-primary">{item.stat}</span>
                <p className="text-muted-foreground mt-1">{item.text}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {isStep && (
        <div className="mt-8">
          <Button
            onClick={onContinue}
            size="lg"
            className="w-full sm:w-auto rounded-full px-8 py-6 text-lg bg-primary hover:bg-primary/90"
          >
            Continue
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </div>
      )}
    </div>
  );
};
