import { useState, useEffect, useCallback } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CheckCircle,
  XCircle,
  Loader2,
  RefreshCw,
  Mail,
  User,
  Clock,
  AlertCircle,
  Eye,
} from "lucide-react";

interface RefundRequest {
  id: string;
  user_id: string;
  email: string;
  brand_name: string;
  email_sequence_id: string | null;
  reason: string | null;
  status: string;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  user_email?: string;
}

interface CreditRefundsTabProps {
  currentAdminId: string | null;
}

export const CreditRefundsTab = ({ currentAdminId }: CreditRefundsTabProps) => {
  const [requests, setRequests] = useState<RefundRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"pending" | "approved" | "denied" | "all">("pending");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [totalCounts, setTotalCounts] = useState({
    pending: 0,
    approved: 0,
    denied: 0,
  });
  
  // Dialog state
  const [selectedRequest, setSelectedRequest] = useState<RefundRequest | null>(null);
  const [actionType, setActionType] = useState<"approve" | "deny" | null>(null);
  const [adminNotes, setAdminNotes] = useState("");

  const fetchCounts = async () => {
    try {
      const { data, error } = await supabase
        .from("email_credit_refund_requests")
        .select("status");

      if (error) throw error;

      const counts = {
        pending: data?.filter(r => r.status === "pending").length || 0,
        approved: data?.filter(r => r.status === "approved").length || 0,
        denied: data?.filter(r => r.status === "denied").length || 0,
      };
      setTotalCounts(counts);
    } catch (error) {
      console.error("Error fetching counts:", error);
    }
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("email_credit_refund_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Fetch user emails for each request
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(r => r.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, email")
          .in("id", userIds);

        const emailMap = new Map(profiles?.map(p => [p.id, p.email]) || []);
        
        const requestsWithEmails = data.map(r => ({
          ...r,
          user_email: emailMap.get(r.user_id) || "Unknown",
        }));
        
        setRequests(requestsWithEmails);
      } else {
        setRequests([]);
      }
    } catch (error: any) {
      console.error("Error fetching refund requests:", error);
      toast.error("Failed to fetch refund requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCounts();
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  const handleAction = async (action: "approve" | "deny") => {
    if (!selectedRequest || !currentAdminId) return;
    
    setProcessingId(selectedRequest.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke("process-credit-refund", {
        body: {
          requestId: selectedRequest.id,
          action,
          adminNotes: adminNotes || undefined,
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (response.error) throw response.error;

      toast.success(action === "approve" 
        ? "Refund approved! Credit restored to user." 
        : "Request denied."
      );
      
      setSelectedRequest(null);
      setActionType(null);
      setAdminNotes("");
      fetchCounts();
      fetchRequests();
    } catch (error: any) {
      console.error("Error processing refund:", error);
      toast.error(error.message || "Failed to process refund request");
    } finally {
      setProcessingId(null);
    }
  };

  const openActionDialog = (request: RefundRequest, action: "approve" | "deny") => {
    setSelectedRequest(request);
    setActionType(action);
    setAdminNotes("");
  };

  const pendingCount = totalCounts.pending;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Pending</Badge>;
      case "approved":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Approved</Badge>;
      case "denied":
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Denied</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-yellow-500/10">
                <Clock className="h-6 w-6 text-yellow-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{totalCounts.pending}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-500/10">
                <CheckCircle className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Approved</p>
                <p className="text-2xl font-bold">{totalCounts.approved}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-red-500/10">
                <XCircle className="h-6 w-6 text-red-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Denied</p>
                <p className="text-2xl font-bold">{totalCounts.denied}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Requests List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Credit Refund Requests
            </CardTitle>
            <Button variant="outline" size="sm" onClick={fetchRequests} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <TabsList className="mb-4">
              <TabsTrigger value="pending" className="gap-2">
                Pending
                {pendingCount > 0 && (
                  <Badge variant="secondary" className="ml-1">{pendingCount}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="approved">Approved</TabsTrigger>
              <TabsTrigger value="denied">Denied</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>

            <div className="space-y-4">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : requests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No {statusFilter === "all" ? "" : statusFilter} refund requests found.
                </div>
              ) : (
                requests.map((request) => (
                  <div
                    key={request.id}
                    className="border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <User className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="font-medium truncate">{request.user_email}</span>
                          {getStatusBadge(request.status)}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Mail className="h-4 w-4 shrink-0" />
                          <span className="truncate">{request.email}</span>
                          <span className="text-muted-foreground/50">•</span>
                          <span className="truncate">{request.brand_name}</span>
                        </div>
                        {request.reason && request.reason.length > 100 ? (
                          <Collapsible>
                            <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                              Reason: {request.reason}
                            </p>
                            <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline mt-1">
                              <span>View full details</span>
                              <ChevronDown className="h-3 w-3" />
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
                                {request.reason}
                              </p>
                            </CollapsibleContent>
                          </Collapsible>
                        ) : request.reason ? (
                          <p className="text-sm text-muted-foreground mt-2">
                            Reason: {request.reason}
                          </p>
                        ) : null}
                        <p className="text-xs text-muted-foreground">
                          Submitted: {format(new Date(request.created_at), "MMM d, yyyy 'at' h:mm a")}
                        </p>
                        {request.admin_notes && request.status !== "pending" && (
                          <p className="text-sm text-muted-foreground italic mt-2">
                            Admin notes: {request.admin_notes}
                          </p>
                        )}
                      </div>
                      
                      {request.status === "pending" && (
                        <div className="flex gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600 border-green-200 hover:bg-green-50"
                            onClick={() => openActionDialog(request, "approve")}
                            disabled={processingId === request.id}
                          >
                            {processingId === request.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Approve
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 border-red-200 hover:bg-red-50"
                            onClick={() => openActionDialog(request, "deny")}
                            disabled={processingId === request.id}
                          >
                            {processingId === request.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <XCircle className="h-4 w-4 mr-1" />
                                Deny
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Tabs>
        </CardContent>
      </Card>

      {/* Action Confirmation Dialog */}
      <Dialog open={!!selectedRequest && !!actionType} onOpenChange={() => {
        setSelectedRequest(null);
        setActionType(null);
        setAdminNotes("");
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === "approve" ? "Approve Refund Request" : "Deny Refund Request"}
            </DialogTitle>
            <DialogDescription>
              {actionType === "approve" 
                ? "This will restore 1 unlock credit to the user's account."
                : "Please provide a reason for denying this request."}
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 py-4">
              <div className="bg-muted p-3 rounded-md space-y-2 text-sm">
                <p><strong>User:</strong> {selectedRequest.user_email}</p>
                <p><strong>Email:</strong> {selectedRequest.email}</p>
                <p><strong>Brand:</strong> {selectedRequest.brand_name}</p>
                {selectedRequest.reason && (
                  <div>
                    <strong>Reason:</strong>
                    <p className="line-clamp-2 mt-1">{selectedRequest.reason}</p>
                    {selectedRequest.reason.length > 100 && (
                      <Collapsible>
                        <CollapsibleTrigger className="flex items-center gap-1 text-xs text-primary hover:underline mt-1">
                          <span>View full details</span>
                          <ChevronDown className="h-3 w-3" />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <p className="mt-1 whitespace-pre-wrap">{selectedRequest.reason}</p>
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Admin Notes {actionType === "deny" && "(Required)"}
                </label>
                <Textarea
                  placeholder={actionType === "approve" 
                    ? "Optional notes..." 
                    : "Explain why this request was denied..."}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSelectedRequest(null);
                setActionType(null);
                setAdminNotes("");
              }}
              disabled={processingId !== null}
            >
              Cancel
            </Button>
            <Button
              variant={actionType === "approve" ? "default" : "destructive"}
              onClick={() => actionType && handleAction(actionType)}
              disabled={processingId !== null || (actionType === "deny" && !adminNotes.trim())}
            >
              {processingId ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : actionType === "approve" ? (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approve Refund
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 mr-2" />
                  Deny Request
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
