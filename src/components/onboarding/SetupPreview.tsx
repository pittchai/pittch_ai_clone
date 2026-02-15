import { useEffect, useState } from "react";
import { Loader2, Check, Search, FileText, TrendingUp, Calculator, MessageSquare, Receipt, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Confetti } from "./Confetti";

interface SetupPreviewProps {
  revenueGoal: string;
  onComplete: () => void;
}

const getRevenueLabel = (goal: string): string => {
  const labels: Record<string, string> = {
    "500_1000": "$500–$1,000", // legacy
    "1000_3000": "$1,000–$3,000",
    "3000_10000": "$3,000–$10,000",
    "10000_20000": "$10,000–$20,000",
    "10000_plus": "$10,000+", // legacy
    "20000_plus": "$20,000+",
  };
  return labels[goal] || goal;
};

export const SetupPreview = ({ revenueGoal, onComplete }: SetupPreviewProps) => {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 4;
      });
    }, 80);

    const timer = setTimeout(() => {
      setLoading(false);
      setShowConfetti(true);
    }, 2500);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [onComplete]);

  const benefits = [
    { icon: Search, text: "Find 10,000+ brands and decision maker emails in your niche" },
    { icon: FileText, text: "Generate pitch emails tailored to your experience level" },
    { icon: TrendingUp, text: "Track replies, follow-ups, and deals automatically" },
    { icon: Calculator, text: `Help you reach ${getRevenueLabel(revenueGoal)} faster` },
    { icon: MessageSquare, text: "Recommend optimal rates and assist with negotiation using AI" },
    { icon: Receipt, text: "Provide AI tools to create brand-ready content and get paid faster" },
  ];

  return (
    <>
      {showConfetti && <Confetti />}
      <div className="w-full max-w-lg mx-auto text-center animate-in fade-in duration-300">
        {loading ? (
        <div className="space-y-6">
          <Loader2 className="h-16 w-16 animate-spin text-primary mx-auto" />
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Your UGC deal engine is being set up
          </h2>
          <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-200 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-muted-foreground">Preparing your workspace…</p>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <Check className="h-8 w-8 text-emerald-600" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Your setup is ready!
          </h2>
          <p className="text-muted-foreground mb-6">
            Based on your answers, Pittch will:
          </p>
          <div className="text-left space-y-3">
            {benefits.map((benefit, index) => (
              <div
                key={index}
                className="flex items-start gap-3 animate-in fade-in slide-in-from-left-4"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <benefit.icon className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="text-foreground">{benefit.text}</span>
              </div>
              ))}
            </div>
            <Button 
              onClick={onComplete}
              className="mt-8 w-full animate-in fade-in slide-in-from-bottom-4"
              style={{ animationDelay: `${benefits.length * 100 + 200}ms` }}
            >
              Continue
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </>
  );
};
