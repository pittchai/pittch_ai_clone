import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface BlurredContactProps {
  name: string;
  title?: string;
}

const BlurredContact = ({ name, title }: BlurredContactProps) => {
  const navigate = useNavigate();

  return (
    <div className="relative group">
      <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
          <span className="text-lg font-semibold text-muted-foreground">
            {name?.charAt(0)?.toUpperCase() || '?'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">{name}</p>
          {title && <p className="text-sm text-muted-foreground truncate">{title}</p>}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm text-muted-foreground blur-sm select-none">
              ●●●●●●@●●●●●.com
            </span>
            <Lock className="h-3 w-3 text-muted-foreground" />
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => navigate('/subscription')}
        >
          Unlock
        </Button>
      </div>
    </div>
  );
};

export default BlurredContact;
