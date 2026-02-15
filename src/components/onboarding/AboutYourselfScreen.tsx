import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ArrowRight, Shield, Check } from "lucide-react";

interface AboutYourselfScreenProps {
  onContinue: (data: { fullName: string; gender: string; creatorType: string }) => void;
  initialData?: { fullName: string; gender: string; creatorType: string };
  googleUserName?: string;
}

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const creatorTypeOptions = [
  { value: "ugc_creator", label: "UGC Creator" },
  { value: "influencer", label: "Influencer" },
  { value: "both", label: "Both" },
];

export const AboutYourselfScreen = ({ onContinue, initialData, googleUserName }: AboutYourselfScreenProps) => {
  const [fullName, setFullName] = useState(initialData?.fullName || googleUserName || "");
  const [gender, setGender] = useState(initialData?.gender || "");
  const [creatorType, setCreatorType] = useState(initialData?.creatorType || "");

  const isComplete = fullName.trim() && gender && creatorType;

  const handleContinue = () => {
    if (isComplete) {
      onContinue({ fullName: fullName.trim(), gender, creatorType });
    }
  };

  // Extract first name for welcome message
  const firstName = googleUserName?.split(" ")[0];

  return (
    <div className="w-full max-w-md mx-auto animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="text-center mb-8">
        {googleUserName ? (
          <>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
              Welcome, {firstName}! 👋
            </h2>
            <p className="text-muted-foreground">
              Just a few more details to personalize your experience
            </p>
          </>
        ) : (
          <>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
              Tell us about yourself 👋
            </h2>
            <p className="text-muted-foreground">
              This helps us personalize your experience
            </p>
          </>
        )}
      </div>

      <Card className="p-6 border border-border bg-card space-y-6">
        {/* Full Name */}
        <div className="space-y-2">
          <Label htmlFor="fullName" className="text-foreground">Full Name</Label>
          <Input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className="h-12"
          />
        </div>

        {/* Gender */}
        <div className="space-y-3">
          <Label className="text-foreground">Gender</Label>
          <div className="grid grid-cols-3 gap-3">
            {genderOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setGender(option.value)}
                className={`relative p-4 rounded-xl border-2 transition-all duration-200 text-center ${
                  gender === option.value
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50 bg-background"
                }`}
              >
                {gender === option.value && (
                  <div className="absolute top-2 right-2">
                    <Check className="h-4 w-4 text-primary" />
                  </div>
                )}
                <span className="font-medium text-foreground">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Creator Type */}
        <div className="space-y-3">
          <Label className="text-foreground">What type of creator are you?</Label>
          <div className="grid grid-cols-3 gap-3">
            {creatorTypeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setCreatorType(option.value)}
                className={`relative p-4 rounded-xl border-2 transition-all duration-200 text-center ${
                  creatorType === option.value
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50 bg-background"
                }`}
              >
                {creatorType === option.value && (
                  <div className="absolute top-2 right-2">
                    <Check className="h-4 w-4 text-primary" />
                  </div>
                )}
                <span className="font-medium text-foreground text-sm">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={handleContinue}
          size="lg"
          className="w-full h-12 text-base rounded-full bg-primary hover:bg-primary/90"
          disabled={!isComplete}
        >
          Continue
          <ArrowRight className="ml-2 h-5 w-5" />
        </Button>
      </Card>

      <div className="flex items-center justify-center gap-2 mt-6 text-sm text-muted-foreground">
        <Shield className="h-4 w-4" />
        <span>Your data is secure and encrypted</span>
      </div>
    </div>
  );
};
