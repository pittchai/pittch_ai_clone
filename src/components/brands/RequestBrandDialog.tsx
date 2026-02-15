import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Clock, Building2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const requestSchema = z.object({
  brand_name: z.string().min(1, "Brand name is required").max(100),
  brand_url: z.string().min(1, "Website is required").regex(
    /^(www\.)?[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z]{2,})+$/,
    "Please enter a valid domain (e.g. brand.com or www.brand.com)"
  ),
  region: z.string().optional(),
});

type RequestFormValues = z.infer<typeof requestSchema>;

interface RequestBrandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const regions = [
  "Global",
  "North America",
  "South America",
  "Europe",
  "Asia",
  "Australia & Oceania",
  "Middle East",
  "Africa",
];

export function RequestBrandDialog({
  open,
  onOpenChange,
}: RequestBrandDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      brand_name: "",
      brand_url: "",
      region: "",
    },
  });

  const onSubmit = async (values: RequestFormValues) => {
    setIsSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Please sign in to request a brand");
        return;
      }

      const { error } = await supabase.from("brand_requests").insert({
        user_id: user.id,
        brand_name: values.brand_name,
        brand_url: values.brand_url,
        region: values.region || null,
      });

      if (error) throw error;

      toast.success("Brand request submitted! We'll add it within 72 hours.");
      form.reset();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error submitting brand request:", error);
      toast.error("Failed to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="sm:max-w-md">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Request a Brand
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="text-left">
            <span className="flex items-start gap-2 mt-2 p-3 bg-muted/50 rounded-lg">
              <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <span className="text-sm">
                Can't find a brand you want to pitch? Request it and we'll add
                it to our directory within <strong>72 hours</strong>.
              </span>
            </span>
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 px-4 sm:px-0 flex-1 overflow-y-auto">
            <FormField
              control={form.control}
              name="brand_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Brand Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Nike, Apple, Glossier" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="brand_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website URL *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="brand.com or www.brand.com"
                      {...field}
                    />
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
                  <FormLabel>Region (optional)</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a region" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {regions.map((region) => (
                        <SelectItem key={region} value={region}>
                          {region}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ResponsiveDialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Request
              </Button>
            </ResponsiveDialogFooter>
          </form>
        </Form>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
