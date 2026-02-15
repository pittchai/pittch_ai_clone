import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Unlock } from "lucide-react";

const brandSchema = z.object({
  name: z.string()
    .trim()
    .min(1, { message: "Brand name is required" })
    .max(100, { message: "Brand name must be less than 100 characters" }),
  website: z.string()
    .trim()
    .url({ message: "Must be a valid URL" })
    .max(255, { message: "URL must be less than 255 characters" })
    .optional()
    .or(z.literal('')),
  decision_maker_name: z.string()
    .trim()
    .min(1, { message: "Decision maker name is required" })
    .max(100, { message: "Name must be less than 100 characters" }),
  decision_maker_title: z.string()
    .trim()
    .min(1, { message: "Job title is required" })
    .max(100, { message: "Title must be less than 100 characters" }),
  decision_maker_email: z.string()
    .trim()
    .email({ message: "Must be a valid email address" })
    .max(255, { message: "Email must be less than 255 characters" }),
});

type BrandFormValues = z.infer<typeof brandSchema>;

interface AddBrandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  category: string;
  onSuccess: () => void;
}

const AddBrandDialog = ({ open, onOpenChange, campaignId, category, onSuccess }: AddBrandDialogProps) => {
  const [loading, setLoading] = useState(false);

  const form = useForm<BrandFormValues>({
    resolver: zodResolver(brandSchema),
    defaultValues: {
      name: "",
      website: "",
      decision_maker_name: "",
      decision_maker_title: "",
      decision_maker_email: "",
    },
  });

  const onSubmit = async (values: BrandFormValues) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from('brands').insert({
        campaign_id: campaignId,
        name: values.name,
        website: values.website || null,
        category: category,
        decision_maker_name: values.decision_maker_name,
        decision_maker_title: values.decision_maker_title,
        decision_maker_email: values.decision_maker_email,
      });

      if (error) throw error;

      // Auto-unlock manually added brand emails via edge function (enforces subscription check)
      // This will silently fail for non-subscribers due to RLS, which is intentional
      try {
        await supabase.functions.invoke('unlock-emails', {
          body: { 
            emails: [{ 
              email: values.decision_maker_email, 
              brandName: values.name 
            }] 
          }
        });
      } catch (unlockError) {
        // Non-critical: brand is added even if unlock fails (e.g., non-subscriber)
        console.warn('Could not auto-unlock email:', unlockError);
      }

      toast.success("Brand added successfully!");
      form.reset();
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Error adding brand:', error);
      toast.error(error.message || "Failed to add brand");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add Brand Manually</DialogTitle>
          <DialogDescription>
            Add a brand and decision maker to your campaign
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Brand Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Glossier" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website</FormLabel>
                  <FormControl>
                    <Input placeholder="https://brand.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decision_maker_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Decision Maker Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Sarah Johnson" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decision_maker_title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job Title *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Marketing Director" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decision_maker_email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Address *</FormLabel>
                  <FormControl>
                    <Input placeholder="sarah@brand.com" type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Auto-unlock indicator */}
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
              <Unlock className="h-4 w-4 text-green-600 flex-shrink-0" />
              <p className="text-sm text-green-700">
                This email will be <span className="font-medium">automatically unlocked</span> at no credit cost
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading} className="bg-gradient-primary">
                {loading ? "Adding..." : "Add Brand"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AddBrandDialog;
