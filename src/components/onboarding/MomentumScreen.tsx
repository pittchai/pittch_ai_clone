import { Button } from "@/components/ui/button";
import { Rocket, ArrowRight } from "lucide-react";

interface MomentumScreenProps {
  onContinue: () => void;
}

export const MomentumScreen = ({ onContinue }: MomentumScreenProps) => {
  return (
    <div className="w-full max-w-lg mx-auto text-center animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-8">
        <Rocket className="h-10 w-10 text-primary" />
      </div>
      <div className="mb-6">
        <span className="inline-block px-4 py-2 bg-primary/10 text-primary font-semibold rounded-full text-sm mb-4">
          Setup 20% complete
        </span>
      </div>
      <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-4">
        Let's personalize your experience
      </h2>
      <p className="text-lg text-muted-foreground mb-8">
        Creators who complete setup land deals <span className="font-semibold text-primary">3x faster</span>
      </p>
      <Button
        onClick={onContinue}
        size="lg"
        className="w-full sm:w-auto rounded-full px-8 py-6 text-lg bg-primary hover:bg-primary/90"
      >
        Continue
        <ArrowRight className="ml-2 h-5 w-5" />
      </Button>
    </div>
  );
};
