 import { useState, useEffect } from "react";
 import {
   Dialog,
   DialogContent,
   DialogHeader,
   DialogTitle,
 } from "@/components/ui/dialog";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Checkbox } from "@/components/ui/checkbox";
 import { ScrollArea } from "@/components/ui/scroll-area";
 import { Heart, Plus, Loader2, FolderPlus } from "lucide-react";
 import { BrandList } from "@/hooks/useBrandLists";
 import { cn } from "@/lib/utils";
 
 interface AddToListDialogProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   brandId: string;
   brandName: string;
   lists: BrandList[];
   isInList: (listId: string, leadId: string) => boolean;
   onAddToList: (listId: string) => Promise<boolean>;
   onRemoveFromList: (listId: string) => Promise<boolean>;
   onCreateList: (name: string) => Promise<BrandList | null>;
   isLoading?: boolean;
 }
 
 export const AddToListDialog = ({
   open,
   onOpenChange,
   brandId,
   brandName,
   lists,
   isInList,
   onAddToList,
   onRemoveFromList,
   onCreateList,
   isLoading = false,
 }: AddToListDialogProps) => {
   const [newListName, setNewListName] = useState("");
   const [isCreating, setIsCreating] = useState(false);
   const [togglingLists, setTogglingLists] = useState<Set<string>>(new Set());
 
   // Reset state when dialog closes
   useEffect(() => {
     if (!open) {
       setNewListName("");
       setIsCreating(false);
       setTogglingLists(new Set());
     }
   }, [open]);
 
   const handleToggleList = async (listId: string) => {
     if (togglingLists.has(listId)) return;
 
     setTogglingLists(prev => new Set(prev).add(listId));
 
     try {
       const isCurrentlyInList = isInList(listId, brandId);
       if (isCurrentlyInList) {
         await onRemoveFromList(listId);
       } else {
         await onAddToList(listId);
       }
     } finally {
       setTogglingLists(prev => {
         const next = new Set(prev);
         next.delete(listId);
         return next;
       });
     }
   };
 
   const handleCreateList = async () => {
     if (!newListName.trim() || isCreating) return;
 
     setIsCreating(true);
     try {
       const newList = await onCreateList(newListName.trim());
       if (newList) {
         // Automatically add brand to the new list
         await onAddToList(newList.id);
         setNewListName("");
       }
     } finally {
       setIsCreating(false);
     }
   };
 
   const handleKeyDown = (e: React.KeyboardEvent) => {
     if (e.key === "Enter" && newListName.trim()) {
       e.preventDefault();
       handleCreateList();
     }
   };
 
   return (
     <Dialog open={open} onOpenChange={onOpenChange}>
       <DialogContent className="sm:max-w-md">
         <DialogHeader>
           <DialogTitle className="text-lg">
             Add "{brandName}" to list
           </DialogTitle>
         </DialogHeader>
 
         {isLoading ? (
           <div className="flex items-center justify-center py-8">
             <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
           </div>
         ) : (
           <>
             <ScrollArea className="max-h-[300px] pr-4">
               <div className="space-y-2">
                 {lists.map((list) => {
                   const checked = isInList(list.id, brandId);
                   const toggling = togglingLists.has(list.id);
 
                   return (
                     <div
                       key={list.id}
                       className={cn(
                         "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                         checked
                           ? "border-primary bg-primary/5"
                           : "border-border hover:border-primary/50 hover:bg-muted/50"
                       )}
                       onClick={() => !toggling && handleToggleList(list.id)}
                     >
                       {toggling ? (
                         <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                       ) : (
                         <Checkbox
                           checked={checked}
                           className="pointer-events-none"
                         />
                       )}
                       <div className="flex-1 min-w-0">
                         <div className="flex items-center gap-2">
                           {list.is_default && (
                             <Heart className="h-4 w-4 text-red-500 fill-red-500 shrink-0" />
                           )}
                           <span className="font-medium truncate">
                             {list.name}
                           </span>
                         </div>
                         <span className="text-xs text-muted-foreground">
                           {list.brand_count} brand{list.brand_count !== 1 ? "s" : ""}
                         </span>
                       </div>
                     </div>
                   );
                 })}
 
                 {lists.length === 0 && (
                   <div className="text-center py-6 text-muted-foreground">
                     <FolderPlus className="h-8 w-8 mx-auto mb-2 opacity-50" />
                     <p className="text-sm">No lists yet. Create your first one!</p>
                   </div>
                 )}
               </div>
             </ScrollArea>
 
             {/* Create new list */}
             <div className="flex gap-2 pt-2 border-t">
               <Input
                 placeholder="Create new list..."
                 value={newListName}
                 onChange={(e) => setNewListName(e.target.value)}
                 onKeyDown={handleKeyDown}
                 disabled={isCreating}
               />
               <Button
                 size="icon"
                 onClick={handleCreateList}
                 disabled={!newListName.trim() || isCreating}
               >
                 {isCreating ? (
                   <Loader2 className="h-4 w-4 animate-spin" />
                 ) : (
                   <Plus className="h-4 w-4" />
                 )}
               </Button>
             </div>
           </>
         )}
       </DialogContent>
     </Dialog>
   );
 };