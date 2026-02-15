import * as React from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Drawer as DrawerPrimitive } from "vaul";
import { cn } from "@/lib/utils";

interface ResponsiveDialogProps {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const ResponsiveDialog = ({ children, open, onOpenChange }: ResponsiveDialogProps) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} direction="right">
        {children}
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children}
    </Dialog>
  );
};

interface ResponsiveDialogContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

const ResponsiveDialogContent = React.forwardRef<HTMLDivElement, ResponsiveDialogContentProps>(
  ({ children, className, ...props }, ref) => {
    const isMobile = useIsMobile();

    if (isMobile) {
      return (
        <DrawerPortal>
          <DrawerOverlay />
          <DrawerPrimitive.Content
            className="fixed inset-0 z-50 h-[100dvh] w-full flex flex-col bg-background"
          >
            <div className={cn("flex-1 overflow-hidden flex flex-col", className)} {...props}>
              {children}
            </div>
          </DrawerPrimitive.Content>
        </DrawerPortal>
      );
    }

    return (
      <DialogContent ref={ref} className={className} {...props}>
        {children}
      </DialogContent>
    );
  }
);
ResponsiveDialogContent.displayName = "ResponsiveDialogContent";

interface ResponsiveDialogHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

const ResponsiveDialogHeader = ({ children, className, ...props }: ResponsiveDialogHeaderProps) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <DrawerHeader className={cn("text-left relative", className)} {...props}>
        {children}
        <DrawerClose className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
          <X className="h-5 w-5" />
          <span className="sr-only">Close</span>
        </DrawerClose>
      </DrawerHeader>
    );
  }

  return (
    <DialogHeader className={className} {...props}>
      {children}
    </DialogHeader>
  );
};

interface ResponsiveDialogTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
  className?: string;
}

const ResponsiveDialogTitle = React.forwardRef<HTMLHeadingElement, ResponsiveDialogTitleProps>(
  ({ children, className, ...props }, ref) => {
    const isMobile = useIsMobile();

    if (isMobile) {
      return (
        <DrawerTitle ref={ref} className={className} {...props}>
          {children}
        </DrawerTitle>
      );
    }

    return (
      <DialogTitle ref={ref} className={className} {...props}>
        {children}
      </DialogTitle>
    );
  }
);
ResponsiveDialogTitle.displayName = "ResponsiveDialogTitle";

interface ResponsiveDialogDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children: React.ReactNode;
  className?: string;
}

const ResponsiveDialogDescription = React.forwardRef<HTMLParagraphElement, ResponsiveDialogDescriptionProps>(
  ({ children, className, ...props }, ref) => {
    const isMobile = useIsMobile();

    if (isMobile) {
      return (
        <DrawerDescription ref={ref} className={className} {...props}>
          {children}
        </DrawerDescription>
      );
    }

    return (
      <DialogDescription ref={ref} className={className} {...props}>
        {children}
      </DialogDescription>
    );
  }
);
ResponsiveDialogDescription.displayName = "ResponsiveDialogDescription";

interface ResponsiveDialogFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

const ResponsiveDialogFooter = ({ children, className, ...props }: ResponsiveDialogFooterProps) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <DrawerFooter className={cn("pt-2", className)} {...props}>
        {children}
      </DrawerFooter>
    );
  }

  return (
    <DialogFooter className={className} {...props}>
      {children}
    </DialogFooter>
  );
};

const ResponsiveDialogClose = DrawerClose;

export {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogClose,
};
