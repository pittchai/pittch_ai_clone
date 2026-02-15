import { useState } from "react";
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

interface AddLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddLeadDialog({ open, onOpenChange, onSuccess }: AddLeadDialogProps) {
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

  const onSubmit = async (values: LeadFormValues) => {
    setIsSaving(true);
    try {
      // Check for duplicate contact by email before inserting
      if (values.decision_maker_email) {
        const emailLower = values.decision_maker_email.toLowerCase().trim();
        const { data: existingByEmail, error: checkError } = await supabase
          .from("lead_pool")
          .select("id, name, decision_maker_name")
          .eq("decision_maker_email", emailLower)
          .limit(1);

        if (checkError) {
          console.error("Error checking for duplicate:", checkError);
        } else if (existingByEmail && existingByEmail.length > 0) {
          const existing = existingByEmail[0];
          toast.error(
            `Contact with email "${values.decision_maker_email}" already exists for brand "${existing.name}"${existing.decision_maker_name ? ` (${existing.decision_maker_name})` : ""}`
          );
          setIsSaving(false);
          return;
        }
      }

      const { error } = await supabase.from("lead_pool").insert({
        name: values.name,
        website: values.website || null,
        category: values.category,
        decision_maker_name: values.decision_maker_name || null,
        decision_maker_title: values.decision_maker_title || null,
        decision_maker_email: values.decision_maker_email?.toLowerCase().trim() || null,
        region: values.region || "Global",
        source: "manual_entry",
      });

      if (error) throw error;

      toast.success("Lead added successfully");
      form.reset();
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error adding lead:", error);
      toast.error("Failed to add lead");
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      form.reset();
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Lead</DialogTitle>
          <DialogDescription>
            Add a single lead manually to the lead pool.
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
              <Button type="button" variant="outline" onClick={() => handleClose(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  "Add Lead"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
