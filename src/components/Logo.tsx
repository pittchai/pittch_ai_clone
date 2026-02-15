import { cn } from "@/lib/utils";
import pittchLogo from "@/assets/pittch-logo.png";
import pittchIcon from "@/assets/pittch-icon.png";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  iconOnly?: boolean;
  className?: string;
}

const Logo = ({ size = "md", showText = false, iconOnly = false, className }: LogoProps) => {
  const sizeClasses = {
    sm: "h-6",
    md: "h-8",
    lg: "h-10"
  };

  const iconSizeClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-10 w-10"
  };

  return (
    <div className={cn("flex items-center overflow-hidden", className)}>
      <div className="relative">
        <img 
          src={pittchIcon} 
          alt="Pittch" 
          className={cn(
            iconSizeClasses[size],
            "transition-all duration-300 ease-in-out",
            iconOnly ? "opacity-100 scale-100" : "opacity-0 scale-75 absolute"
          )}
        />
        <img 
          src={pittchLogo} 
          alt="Pittch" 
          className={cn(
            sizeClasses[size], 
            "w-auto transition-all duration-300 ease-in-out",
            iconOnly ? "opacity-0 scale-75 absolute" : "opacity-100 scale-100"
          )}
        />
      </div>
    </div>
  );
};

export default Logo;
