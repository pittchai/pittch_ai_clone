import { useState, useEffect } from "react";
 import { useNavigate } from "react-router-dom";
 import {
   Dialog,
   DialogContent,
   DialogHeader,
   DialogTitle,
   DialogDescription,
   DialogFooter,
 } from "@/components/ui/dialog";
 import { Button } from "@/components/ui/button";
 import { Input } from "@/components/ui/input";
 import { Label } from "@/components/ui/label";
 import { Loader2, Rocket } from "lucide-react";
 import { BrandList } from "@/hooks/useBrandLists";
 import { supabase } from "@/integrations/supabase/client";
 import { toast } from "sonner";
 
 interface CreateCampaignFromListDialogProps {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   list: BrandList | null;
   brandIds: string[];
 }
 
 export const CreateCampaignFromListDialog = ({
   open,
   onOpenChange,
   list,
   brandIds,
 }: CreateCampaignFromListDialogProps) => {
   const navigate = useNavigate();
   const [campaignName, setCampaignName] = useState("");
   const [isCreating, setIsCreating] = useState(false);
 
  // Reset form when dialog opens with list name
  useEffect(() => {
     if (open && list) {
       setCampaignName(list.name);
     }
  }, [open, list]);
 
   const handleCreate = async () => {
     if (!list || !campaignName.trim() || isCreating) return;
 
     setIsCreating(true);
     try {
       const { data: { user } } = await supabase.auth.getUser();
       if (!user) throw new Error("Not authenticated");
 
       // Create campaign
       const { data: campaign, error: campaignError } = await supabase
         .from("campaigns")
         .insert({
           user_id: user.id,
           name: campaignName.trim(),
           category: "Custom List",
           source_list_id: list.id,
           status: "active",
         })
         .select()
         .single();
 
       if (campaignError) throw campaignError;
 
       // Fetch brand details from lead_pool
       const { data: leads, error: leadsError } = await supabase
         .from("lead_pool")
         .select("*")
         .in("id", brandIds);
 
       if (leadsError) throw leadsError;
 
       if (leads && leads.length > 0) {
         // Copy brands to campaign brands table
         const brandsToInsert = leads.map((lead) => ({
           campaign_id: campaign.id,
           name: lead.name,
           category: lead.category || "Custom List",
           website: lead.website,
           logo_url: lead.logo_url,
           decision_maker_name: lead.decision_maker_name,
           decision_maker_email: lead.decision_maker_email,
           decision_maker_title: lead.decision_maker_title,
           region: lead.region,
         }));
 
         const { error: insertError } = await supabase
           .from("brands")
           .insert(brandsToInsert);
 
         if (insertError) throw insertError;
       }
 
       toast.success(`Campaign "${campaignName}" created with ${brandIds.length} brands`);
       onOpenChange(false);
       navigate(`/campaigns/${campaign.id}`);
     } catch (err) {
       console.error("Error creating campaign:", err);
       toast.error("Failed to create campaign");
     } finally {
       setIsCreating(false);
     }
   };
 
   if (!list) return null;
 
   return (
     <Dialog open={open} onOpenChange={onOpenChange}>
       <DialogContent className="sm:max-w-md">
         <DialogHeader>
           <DialogTitle className="flex items-center gap-2">
             <Rocket className="h-5 w-5 text-primary" />
             Create Campaign from List
           </DialogTitle>
           <DialogDescription>
             Create a new campaign with {brandIds.length} brand
             {brandIds.length !== 1 ? "s" : ""} from "{list.name}"
           </DialogDescription>
         </DialogHeader>
 
         <div className="space-y-4 py-4">
           <div className="space-y-2">
             <Label htmlFor="campaign-name">Campaign Name</Label>
             <Input
               id="campaign-name"
               value={campaignName}
               onChange={(e) => setCampaignName(e.target.value)}
               placeholder="Enter campaign name..."
             />
           </div>
         </div>
 
         <DialogFooter>
           <Button
             variant="outline"
             onClick={() => onOpenChange(false)}
             disabled={isCreating}
           >
             Cancel
           </Button>
           <Button
             onClick={handleCreate}
             disabled={!campaignName.trim() || isCreating}
           >
             {isCreating ? (
               <Loader2 className="h-4 w-4 animate-spin mr-2" />
             ) : (
               <Rocket className="h-4 w-4 mr-2" />
             )}
             Create Campaign
           </Button>
         </DialogFooter>
       </DialogContent>
     </Dialog>
   );
 };