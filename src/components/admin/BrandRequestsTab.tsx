import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Building2,
  RefreshCw,
  ExternalLink,
  Mail,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface BrandRequest {
  id: string;
  user_id: string;
  brand_name: string;
  brand_url: string | null;
  region: string | null;
  status: string;
  admin_notes: string | null;
  fulfilled_at: string | null;
  created_at: string;
  user_email?: string;
  user_name?: string;
}

export function BrandRequestsTab() {
  const [requests, setRequests] = useState<BrandRequest[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [stats, setStats] = useState({
    pending: 0,
    fulfilled: 0,
    rejected: 0,
    total: 0,
  });

  // Dialog state
  const [selectedRequest, setSelectedRequest] = useState<BrandRequest | null>(null);
  const [dialogAction, setDialogAction] = useState<"fulfill" | "reject" | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch requests with user info by joining profiles
      const { data: requestsData, error: requestsError } = await supabase
        .from("brand_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (requestsError) throw requestsError;

      // Fetch user emails for each request
      const userIds = [...new Set(requestsData?.map((r) => r.user_id) || [])];
      
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .in("id", userIds);

      const profilesMap = new Map(
        profilesData?.map((p) => [p.id, { email: p.email, name: p.full_name }]) || []
      );

      const enrichedRequests = (requestsData || []).map((r) => ({
        ...r,
        user_email: profilesMap.get(r.user_id)?.email || "Unknown",
        user_name: profilesMap.get(r.user_id)?.name || null,
      }));

      setRequests(enrichedRequests);

      // Calculate stats
      const pending = enrichedRequests.filter((r) => r.status === "pending").length;
      const fulfilled = enrichedRequests.filter((r) => r.status === "fulfilled").length;
      const rejected = enrichedRequests.filter((r) => r.status === "rejected").length;

      setStats({
        pending,
        fulfilled,
        rejected,
        total: enrichedRequests.length,
      });
    } catch (error) {
      console.error("Error fetching brand requests:", error);
      toast.error("Failed to fetch brand requests");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleAction = async () => {
    if (!selectedRequest || !dialogAction) return;

    setIsUpdating(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const updateData: Record<string, unknown> = {
        status: dialogAction === "fulfill" ? "fulfilled" : "rejected",
        admin_notes: adminNotes || null,
      };

      if (dialogAction === "fulfill") {
        updateData.fulfilled_at = new Date().toISOString();
        updateData.fulfilled_by = user?.id;
      }

      const { error } = await supabase
        .from("brand_requests")
        .update(updateData)
        .eq("id", selectedRequest.id);

      if (error) throw error;

      // Send notification email via edge function
      if (dialogAction === "fulfill") {
        const { data, error: emailError } = await supabase.functions.invoke(
          "fulfill-brand-request",
          {
            body: {
              requestId: selectedRequest.id,
              userEmail: selectedRequest.user_email,
              brandName: selectedRequest.brand_name,
              brandUrl: selectedRequest.brand_url,
            },
          }
        );

        if (emailError || data?.error) {
          console.error("Failed to send notification email:", emailError || data?.error);
          toast.warning(
            "Request fulfilled but notification email failed to send. Please notify user manually."
          );
        } else {
          toast.success("Request fulfilled! User has been notified.");
        }
      } else {
        toast.success("Request rejected.");
      }

      setSelectedRequest(null);
      setDialogAction(null);
      setAdminNotes("");
      fetchRequests();
    } catch (error) {
      console.error("Error updating request:", error);
      toast.error("Failed to update request");
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="gap-1">
            <Clock className="h-3 w-3" />
            Pending
          </Badge>
        );
      case "fulfilled":
        return (
          <Badge className="gap-1 bg-green-500/10 text-green-600 border-green-500/20">
            <CheckCircle2 className="h-3 w-3" />
            Fulfilled
          </Badge>
        );
      case "rejected":
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            Rejected
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), "MMM d, yyyy h:mm a");
    } catch {
      return "-";
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-yellow-500/10">
                <Clock className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{stats.pending}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fulfilled</p>
                <p className="text-2xl font-bold">{stats.fulfilled}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-red-500/10">
                <XCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Rejected</p>
                <p className="text-2xl font-bold">{stats.rejected}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Requests</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Requests Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Brand Requests</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRequests}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {requests.length === 0 && !isLoading ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No brand requests yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Brand Name</TableHead>
                    <TableHead>Website</TableHead>
                    <TableHead>Region</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">
                            {request.user_name || "—"}
                          </span>
                          <a
                            href={`mailto:${request.user_email}`}
                            className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
                          >
                            <Mail className="h-3 w-3" />
                            {request.user_email}
                          </a>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">
                        {request.brand_name}
                      </TableCell>
                      <TableCell>
                        {request.brand_url ? (
                          (() => {
                            const urlString = request.brand_url.startsWith('http') 
                              ? request.brand_url 
                              : `https://${request.brand_url}`;
                            let displayDomain = request.brand_url;
                            try {
                              displayDomain = new URL(urlString).hostname.replace('www.', '');
                            } catch {
                              // Keep original if parsing fails
                            }
                            return (
                              <a
                                href={urlString}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-primary hover:underline flex items-center gap-1"
                              >
                                {displayDomain}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            );
                          })()
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {request.region || (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(request.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(request.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        {request.status === "pending" && (
                          <div className="flex flex-col sm:flex-row justify-end gap-1 sm:gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => {
                                setSelectedRequest(request);
                                setDialogAction("fulfill");
                              }}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Fulfill
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1 text-destructive hover:text-destructive"
                              onClick={() => {
                                setSelectedRequest(request);
                                setDialogAction("reject");
                              }}
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </Button>
                          </div>
                        )}
                        {request.status !== "pending" && request.admin_notes && (
                          <span className="text-xs text-muted-foreground italic">
                            {request.admin_notes}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Confirmation Dialog */}
      <AlertDialog
        open={!!selectedRequest && !!dialogAction}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedRequest(null);
            setDialogAction(null);
            setAdminNotes("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {dialogAction === "fulfill"
                ? "Fulfill Brand Request"
                : "Reject Brand Request"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {dialogAction === "fulfill" ? (
                <>
                  Mark "{selectedRequest?.brand_name}" as fulfilled? The user will
                  be notified via email that the brand has been added.
                </>
              ) : (
                <>
                  Reject the request for "{selectedRequest?.brand_name}"? You can
                  add a note explaining why.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-4">
            <Textarea
              placeholder={
                dialogAction === "fulfill"
                  ? "Optional: Add any notes..."
                  : "Optional: Reason for rejection..."
              }
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAction}
              disabled={isUpdating}
              className={
                dialogAction === "reject"
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : ""
              }
            >
              {isUpdating ? (
                <RefreshCw className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              {dialogAction === "fulfill" ? "Fulfill & Notify" : "Reject Request"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
