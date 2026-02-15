import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface QuestionOption {
  value: string;
  label: string;
}

interface QuestionCardProps {
  question: string;
  options: QuestionOption[];
  onSelect: (value: string) => void;
  selectedValue?: string;
}

export const QuestionCard = ({ question, options, onSelect, selectedValue }: QuestionCardProps) => {
  return (
    <div className="w-full max-w-lg mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <h2 className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-8">
        {question}
      </h2>
      <div className="space-y-3">
        {options.map((option) => (
          <Card
            key={option.value}
            onClick={() => onSelect(option.value)}
            className={cn(
              "p-4 sm:p-5 cursor-pointer transition-all duration-200 border-2 hover:border-primary hover:bg-accent/50",
              selectedValue === option.value
                ? "border-primary bg-accent"
                : "border-border bg-card"
            )}
          >
            <span className="text-base sm:text-lg font-medium text-foreground">
              {option.label}
            </span>
          </Card>
        ))}
      </div>
    </div>
  );
};
