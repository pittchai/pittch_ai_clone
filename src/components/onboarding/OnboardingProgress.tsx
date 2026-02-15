import { Progress } from "@/components/ui/progress";

interface OnboardingProgressProps {
  step: number;
  totalSteps: number;
}

export const OnboardingProgress = ({ step, totalSteps }: OnboardingProgressProps) => {
  const percentage = Math.round((step / totalSteps) * 100);

  return (
    <div className="w-48">
      <Progress value={percentage} className="h-2" />
    </div>
  );
};
