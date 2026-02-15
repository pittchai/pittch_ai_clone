import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface GuideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GuideDialog = ({ open, onOpenChange }: GuideDialogProps) => {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl p-0">
        <SheetHeader className="p-4 border-b">
          <SheetTitle>Platform Guide</SheetTitle>
        </SheetHeader>
        <div className="h-[calc(100vh-80px)] overflow-hidden">
          {/* Desktop embed */}
          <div className="hidden md:block relative w-full h-full">
            <iframe 
              src="https://demo.arcade.software/riMctU2vSnERVt8gIw28?embed&embed_mobile=tab&embed_desktop=inline&show_copy_link=true" 
              title="Launch a Bulk AI-Powered Outreach Campaign and Manage Brand Contacts" 
              frameBorder="0" 
              loading="lazy" 
              allowFullScreen 
              allow="clipboard-write" 
              className="absolute top-0 left-0 w-full h-full"
              style={{ colorScheme: 'light' }}
            />
          </div>
          {/* Mobile embed */}
          <div className="md:hidden relative w-full h-full">
            <iframe 
              src="https://demo.arcade.software/riMctU2vSnERVt8gIw28?embed&embed_mobile=inline&embed_desktop=inline&show_copy_link=true" 
              title="Launch a Bulk AI-Powered Outreach Campaign and Manage Brand Contacts" 
              frameBorder="0" 
              loading="lazy" 
              allowFullScreen 
              allow="clipboard-write" 
              className="absolute top-0 left-0 w-full h-full"
              style={{ colorScheme: 'light' }}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default GuideDialog;
