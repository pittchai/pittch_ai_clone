import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";

const categories = [
  "Arts & Crafts",
  "Automotive",
  "Beauty & Cosmetics",
  "Computer & Software",
  "Education",
  "Entertainment",
  "Fashion & Apparel",
  "Food & Beverage",
  "Health & Wellness",
  "Home & Garden",
  "Pets",
  "Professional Services",
  "Real Estate",
  "Restaurants",
  "Retail",
  "Sports & Outdoors",
  "Technology",
  "Travel",
];

const regions = ["Global", "North America", "Europe", "Asia Pacific", "Latin America", "Middle East & Africa"];

const leadSchema = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(100, "Brand name must be under 100 characters"),
  website: z.string().trim().url("Invalid URL format").optional().or(z.literal("")),
  category: z.string().min(1, "Category is required"),
  decision_maker_name: z.string().trim().max(100).optional().or(z.literal("")),
  decision_maker_title: z.string().trim().max(100).optional().or(z.literal("")),
  decision_maker_email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
  region: z.string().optional(),
});

type LeadFormValues = z.infer<typeof leadSchema>;

interface LeadPoolLead {
  id: string;
  name: string;
  website: string | null;
  category: string;
  decision_maker_name: string | null;
  decision_maker_title: string | null;
  decision_maker_email: string | null;
  region: string | null;
  source: string | null;
  created_at: string | null;
  logo_url: string | null;
}

interface EditLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: LeadPoolLead | null;
  onSuccess: () => void;
}

export function EditLeadDialog({ open, onOpenChange, lead, onSuccess }: EditLeadDialogProps) {
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      name: "",
      website: "",
      category: "",
      decision_maker_name: "",
      decision_maker_title: "",
      decision_maker_email: "",
      region: "Global",
    },
  });

  useEffect(() => {
    if (lead && open) {
      form.reset({
        name: lead.name || "",
        website: lead.website || "",
        category: lead.category || "",
        decision_maker_name: lead.decision_maker_name || "",
        decision_maker_title: lead.decision_maker_title || "",
        decision_maker_email: lead.decision_maker_email || "",
        region: lead.region || "Global",
      });
    }
  }, [lead, open, form]);

  const onSubmit = async (values: LeadFormValues) => {
    if (!lead) return;

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from("lead_pool")
        .update({
          name: values.name,
          website: values.website || null,
          category: values.category,
          decision_maker_name: values.decision_maker_name || null,
          decision_maker_title: values.decision_maker_title || null,
          decision_maker_email: values.decision_maker_email || null,
          region: values.region || null,
        })
        .eq("id", lead.id)
        .select();

      if (error) throw error;

      // Check if any rows were actually updated
      if (!data || data.length === 0) {
        throw new Error("No rows updated - you may not have permission to edit this lead");
      }

      toast.success("Lead updated successfully");
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error updating lead:", error);
      toast.error(error.message || "Failed to update lead");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Lead</DialogTitle>
          <DialogDescription>
            Update the details for this lead. Click save when you're done.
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
                    <Input placeholder="Acme Inc." {...field} />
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
                    <Input placeholder="https://example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="decision_maker_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Decision Maker Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Smith" {...field} />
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
                  <FormLabel>Decision Maker Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Marketing Manager" {...field} />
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
                  <FormLabel>Decision Maker Email</FormLabel>
                  <FormControl>
                    <Input placeholder="john@example.com" type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="region"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Region</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a region" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {regions.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
