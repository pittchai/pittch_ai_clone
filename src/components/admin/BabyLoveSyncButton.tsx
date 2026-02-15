import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, CloudDownload, Check, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SyncResult {
  success: boolean;
  message: string;
  imported: number;
  skipped: number;
  errors: number;
  articles: { id: string; title: string; slug: string; status: string }[];
}

export function BabyLoveSyncButton() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);

  const handleSync = async () => {
    setIsSyncing(true);
    setLastResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        toast.error("You must be logged in to sync articles");
        return;
      }

      const { data, error } = await supabase.functions.invoke("babylove-sync", {
        body: { mode: "sync_all", limit: 50 },
      });

      if (error) {
        console.error("Sync error:", error);
        toast.error(`Sync failed: ${error.message}`);
        return;
      }

      setLastResult(data);

      if (data.success) {
        if (data.imported > 0) {
          toast.success(`Imported ${data.imported} articles from BabyLoveGrowth`);
        } else if (data.skipped > 0) {
          toast.info(`No new articles to import (${data.skipped} already exist)`);
        } else {
          toast.info("No articles found to import");
        }
      } else {
        toast.error(data.error || "Sync failed");
      }
    } catch (err) {
      console.error("Sync error:", err);
      toast.error("Failed to sync articles");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <CloudDownload className="h-4 w-4" />
              BabyLoveGrowth Sync
            </CardTitle>
            <CardDescription className="text-sm">
              Import articles from BabyLoveGrowth AI
            </CardDescription>
          </div>
          <Button 
            onClick={handleSync} 
            disabled={isSyncing}
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing..." : "Sync Now"}
          </Button>
        </div>
      </CardHeader>
      
      {lastResult && (
        <CardContent className="pt-0">
          <div className="flex items-center gap-4 text-sm">
            {lastResult.success ? (
              <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10">
                <Check className="h-3 w-3 mr-1" />
                Success
              </Badge>
            ) : (
              <Badge variant="destructive">
                <AlertCircle className="h-3 w-3 mr-1" />
                Failed
              </Badge>
            )}
            <span className="text-muted-foreground">
              {lastResult.imported} imported • {lastResult.skipped} skipped • {lastResult.errors} errors
            </span>
          </div>
          
          {lastResult.articles.length > 0 && (
            <div className="mt-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Imported articles:</p>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {lastResult.articles.map((article) => (
                  <div key={article.id} className="text-xs flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {article.status}
                    </Badge>
                    <span className="truncate">{article.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
