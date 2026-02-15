import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Loader2, DollarSign, Briefcase } from "lucide-react";
import { toast } from "sonner";
import { SiInstagram, SiTiktok, SiYoutube } from "@icons-pack/react-simple-icons";
import type { PortfolioData, PortfolioService } from "@/pages/PortfolioEdit";

interface ServicesTabProps {
  portfolio: PortfolioData;
  services: PortfolioService[];
  setServices: React.Dispatch<React.SetStateAction<PortfolioService[]>>;
}

const PLATFORMS = [
  { value: "TikTok", label: "TikTok", icon: SiTiktok },
  { value: "Instagram", label: "Instagram", icon: SiInstagram },
  { value: "YouTube", label: "YouTube", icon: SiYoutube },
  { value: "UGC", label: "UGC (No Posting)", icon: null },
];

export const ServicesTab = ({ portfolio, services, setServices }: ServicesTabProps) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPlatform, setNewPlatform] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [isContactForPrice, setIsContactForPrice] = useState(false);
  const [adding, setAdding] = useState(false);

  const addService = async () => {
    if (!newTitle.trim()) {
      toast.error("Please enter a service title");
      return;
    }

    setAdding(true);
    try {
      const { data, error } = await supabase
        .from("portfolio_services")
        .insert({
          portfolio_id: portfolio.id,
          title: newTitle.trim(),
          description: newDescription.trim() || null,
          platform: newPlatform || null,
          price: isContactForPrice ? null : (newPrice || null),
          is_contact_for_price: isContactForPrice,
          sort_order: services.length,
        })
        .select()
        .single();

      if (error) throw error;

      setServices([...services, data as PortfolioService]);
      resetForm();
      toast.success("Service added!");
    } catch (error: any) {
      console.error("Error adding service:", error);
      toast.error("Failed to add service");
    } finally {
      setAdding(false);
    }
  };

  const removeService = async (serviceId: string) => {
    try {
      const { error } = await supabase
        .from("portfolio_services")
        .delete()
        .eq("id", serviceId);

      if (error) throw error;

      setServices(services.filter(s => s.id !== serviceId));
      toast.success("Service removed");
    } catch (error: any) {
      toast.error("Failed to remove service");
    }
  };

  const resetForm = () => {
    setNewTitle("");
    setNewDescription("");
    setNewPlatform("");
    setNewPrice("");
    setIsContactForPrice(false);
    setShowAddForm(false);
  };

  const getPlatformIcon = (platform: string) => {
    const p = PLATFORMS.find(item => item.value === platform);
    if (!p?.icon) return null;
    const Icon = p.icon;
    return <Icon className="h-4 w-4" />;
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h3 className="font-semibold text-lg mb-2">Services & Packages</h3>
        <p className="text-sm text-muted-foreground mb-6">
          List your content packages and pricing to help brands understand your offerings.
        </p>

        {/* Services list */}
        {services.length > 0 && (
          <div className="space-y-3 mb-6">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex items-start justify-between p-4 border rounded-lg bg-secondary/30"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    {service.platform ? getPlatformIcon(service.platform) : <Briefcase className="h-4 w-4" />}
                  </div>
                  <div>
                    <h4 className="font-medium">{service.title}</h4>
                    {service.description && (
                      <p className="text-sm text-muted-foreground mt-0.5">{service.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      {service.platform && (
                        <span className="text-xs bg-secondary px-2 py-0.5 rounded">{service.platform}</span>
                      )}
                      <span className="text-sm font-medium text-primary">
                        {service.is_contact_for_price ? "Contact for pricing" : service.price || "—"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => removeService(service.id)}
                  className="text-muted-foreground hover:text-destructive p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add service form */}
        {showAddForm ? (
          <div className="border rounded-lg p-4 space-y-4">
            <h4 className="font-medium flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Add New Service
            </h4>

            <div className="space-y-2">
              <Label htmlFor="serviceTitle">Service Title *</Label>
              <Input
                id="serviceTitle"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., TikTok Video (30-60s)"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="serviceDescription">Description</Label>
              <Textarea
                id="serviceDescription"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g., Includes 1 concept, 2 revisions, and usage rights for 3 months"
                rows={2}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="servicePlatform">Platform</Label>
                <Select value={newPlatform} onValueChange={setNewPlatform}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select platform" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        <span className="flex items-center gap-2">
                          {p.icon && <p.icon className="h-4 w-4" />}
                          {p.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="servicePrice">Price</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="servicePrice"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="500"
                    className="pl-10"
                    disabled={isContactForPrice}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="contactForPrice"
                checked={isContactForPrice}
                onCheckedChange={setIsContactForPrice}
              />
              <Label htmlFor="contactForPrice" className="text-sm">
                Contact for pricing (hide price)
              </Label>
            </div>

            <div className="flex gap-2">
              <Button onClick={addService} disabled={adding || !newTitle.trim()}>
                {adding ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Add Service
              </Button>
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setShowAddForm(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Service Package
          </Button>
        )}

        {services.length === 0 && !showAddForm && (
          <div className="text-center py-8 text-muted-foreground">
            <Briefcase className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No services listed yet. Add your packages above!</p>
          </div>
        )}
      </Card>
    </div>
  );
};
