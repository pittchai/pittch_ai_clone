import { Lock, Zap, Eye, FileText, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

type FeatureType = 'default' | 'contacts' | 'pitch' | 'emails';

interface UpgradePromptProps {
  message: string;
  inline?: boolean;
  feature?: FeatureType;
  trialMessage?: string;
}

const featureIcons: Record<FeatureType, typeof Lock> = {
  default: Lock,
  contacts: Eye,
  pitch: FileText,
  emails: Mail,
};

const UpgradePrompt = ({ message, inline = false, feature = 'default', trialMessage }: UpgradePromptProps) => {
  const navigate = useNavigate();
  const Icon = featureIcons[feature];

  if (inline) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="h-4 w-4" />
        <span>{message}</span>
        <Button
          size="sm"
          variant="link"
          className="h-auto p-0 text-primary"
          onClick={() => navigate('/subscription')}
        >
          Upgrade
        </Button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center rounded-lg z-10">
      <div className="text-center p-6 max-w-sm">
        <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <Icon className="h-8 w-8 text-primary" />
        </div>
        <h3 className="text-lg font-semibold mb-2">Upgrade to Unlock</h3>
        <p className="text-sm text-muted-foreground mb-2">{message}</p>
        {trialMessage && (
          <p className="text-xs text-primary mb-4">{trialMessage}</p>
        )}
        <Button
          size="sm"
          className="bg-gradient-primary shadow-glow-primary"
          onClick={() => navigate('/subscription')}
        >
          <Zap className="h-4 w-4 mr-1" />
          View Plans
        </Button>
      </div>
    </div>
  );
};

export default UpgradePrompt;
