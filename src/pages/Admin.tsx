import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Database,
  Trash2,
  Search,
  RefreshCw,
  Users,
  Globe,
  Tag,
  ShieldAlert,
  Zap,
  CreditCard,
  Shield,
  Clock,
  FileUp,
  PenSquare,
  Image,
  History,
  ShieldCheck,
  UserPlus,
  Download,
  Eye,
  MessageSquarePlus,
  ExternalLink,
  Receipt,
} from "lucide-react";
import AdminBlogPosts from "@/components/blog/AdminBlogPosts";
import AdminBlogCategories from "@/components/blog/AdminBlogCategories";
import AdminBlogTags from "@/components/blog/AdminBlogTags";
import AdminBlogAuthors from "@/components/blog/AdminBlogAuthors";
import AdminBlogRedirects from "@/components/blog/AdminBlogRedirects";
import AdminSiteSettings from "@/components/blog/AdminSiteSettings";
import AdminSEOHealthReport from "@/components/blog/AdminSEOHealthReport";
import BrandLogo from "@/components/BrandLogo";
import AdminBlogComments from "@/components/blog/AdminBlogComments";
import LeadPoolChat from "@/components/admin/LeadPoolChat";
import { ResetUserDialog } from "@/components/admin/ResetUserDialog";
import { SyncSubscriptionDialog } from "@/components/admin/SyncSubscriptionDialog";
import { EditSubscriptionDialog } from "@/components/admin/EditSubscriptionDialog";
import { VerifyCreditPurchaseDialog } from "@/components/admin/VerifyCreditPurchaseDialog";
import { AdminRolesManagement } from "@/components/admin/AdminRolesManagement";
import { EditLeadDialog } from "@/components/admin/EditLeadDialog";
import { AddLeadDialog } from "@/components/admin/AddLeadDialog";
import { UserDetailDialog } from "@/components/admin/UserDetailDialog";
import { BabyLoveSyncButton } from "@/components/admin/BabyLoveSyncButton";
import { CreditRefundsTab } from "@/components/admin/CreditRefundsTab";

import { BrandRequestsTab } from "@/components/admin/BrandRequestsTab";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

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

interface CategoryStats {
  category: string;
  count: number;
}

interface AppUser {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  plan: string;
  status: string;
  access_status: string;
  is_trial: boolean;
  trial_ends_at: string | null;
  ai_credits_used: number;
  ai_credits_limit: number;
  emails_used: number;
  emails_limit: number;
  contacts_used: number;
  contacts_limit: number;
  unlocks_used: number;
  unlocks_limit: number;
  stripe_customer_id: string | null;
  // Onboarding fields
  gender: string | null;
  creator_type: string | null;
  categories: string[] | null;
  follower_count: string | null;
  ugc_experience_level: string | null;
  ugc_revenue_goal: string | null;
  ugc_blocker: string | null;
  ugc_pitch_method: string | null;
  onboarding_completed: boolean | null;
  onboarding_step: number | null;
  // UTM tracking fields
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer_url: string | null;
  landing_page: string | null;
}

type AdminRoleType = "super_admin" | "admin" | "blogger" | null;

const Admin = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState("users");
  const [userRole, setUserRole] = useState<AdminRoleType>(null);

  // Lead Pool State
  const [leads, setLeads] = useState<LeadPoolLead[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStats[]>([]);
  const [leadStats, setLeadStats] = useState({ totalLeads: 0, categoryCount: 0, withEmail: 0, withContact: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  // Users State
  const [users, setUsers] = useState<AppUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState<string>("all");
  const [totalUsers, setTotalUsers] = useState(0);
  const [paidUsersCount, setPaidUsersCount] = useState(0);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);

  // User deletion state
  const [userToDelete, setUserToDelete] = useState<AppUser | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // User reset state
  const [userToReset, setUserToReset] = useState<AppUser | null>(null);

  // User sync subscription state
  const [userToSync, setUserToSync] = useState<AppUser | null>(null);

  // User edit subscription state
  const [userToEdit, setUserToEdit] = useState<AppUser | null>(null);

  // Credit purchase verification dialog
  const [showCreditVerifyDialog, setShowCreditVerifyDialog] = useState(false);

  // User detail dialog
  const [userToView, setUserToView] = useState<AppUser | null>(null);
  const [leadToEdit, setLeadToEdit] = useState<LeadPoolLead | null>(null);
  const [showAddLeadDialog, setShowAddLeadDialog] = useState(false);

  // Website enrichment state
  const [isEnrichingWebsites, setIsEnrichingWebsites] = useState(false);
  const [websiteEnrichStats, setWebsiteEnrichStats] = useState({
    total: 0,
    processed: 0,
    enriched: 0,
    skipped: 0,
    remaining: 0,
  });

  // Logo reset state
  const [isResettingLogos, setIsResettingLogos] = useState(false);
  const [showResetLogosDialog, setShowResetLogosDialog] = useState(false);
  const [logoResetStats, setLogoResetStats] = useState({
    leadPoolCount: 0,
    brandsCount: 0,
  });

  // Logo enrichment state
  const [isEnrichingLogos, setIsEnrichingLogos] = useState(false);
  const [logoEnrichStats, setLogoEnrichStats] = useState({
    total: 0,
    processed: 0,
    enriched: 0,
    failed: 0,
    pending: 0,
  });

  // Lead enrichment state (Logo.dev company data)
  const [isEnrichingLeads, setIsEnrichingLeads] = useState(false);
  const [leadEnrichStats, setLeadEnrichStats] = useState({
    total: 0,
    enriched: 0,
    pending: 0,
    stale: 0,
  });
  const [forceRefreshLeads, setForceRefreshLeads] = useState(false);

  // Audit log state
  interface AuditLogEntry {
    id: string;
    action_type: string;
    admin_user_id: string;
    target_user_id: string;
    target_user_email: string | null;
    details: unknown;
    deleted_counts: unknown;
    toggles_used: unknown;
    reason: string | null;
    created_at: string;
  }
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);

  // Pending subscription count
  const [pendingSubscriptionCount, setPendingSubscriptionCount] = useState(0);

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

  // Check if user is admin on mount
  useEffect(() => {
    const checkAdminStatus = async () => {
      setIsCheckingAuth(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        setCurrentAdminId(user.id);

        // Check for super_admin first
        const { data: isSuperAdmin } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "super_admin",
        });

        if (isSuperAdmin) {
          setUserRole("super_admin");
          setIsAuthenticated(true);
          setIsCheckingAuth(false);
          return;
        }

        // Check for admin
        const { data: isAdmin } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });

        if (isAdmin) {
          setUserRole("admin");
          setIsAuthenticated(true);
          setActiveTab("users"); // Admin default to users tab
          setIsCheckingAuth(false);
          return;
        }

        // Check for blogger
        const { data: isBlogger } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "blogger",
        });

        if (isBlogger) {
          setUserRole("blogger");
          setIsAuthenticated(true);
          setActiveTab("blog"); // Blogger can only see blog
          setIsCheckingAuth(false);
          return;
        }

        // No admin role
        setIsAuthenticated(false);
      } catch (error) {
        console.error("Auth check failed:", error);
        setIsAuthenticated(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkAdminStatus();
  }, [navigate]);

  const fetchLeads = async () => {
    setIsLoading(true);
    try {
      let query = supabase.from("lead_pool").select("*").order("created_at", { ascending: false }).limit(500);

      if (categoryFilter !== "all") {
        query = query.eq("category", categoryFilter);
      }
      if (regionFilter !== "all") {
        query = query.eq("region", regionFilter);
      }
      if (searchQuery) {
        query = query.or(
          `name.ilike.%${searchQuery}%,decision_maker_name.ilike.%${searchQuery}%,decision_maker_email.ilike.%${searchQuery}%`,
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error("Error fetching leads:", error);
      toast.error("Failed to fetch leads");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCategoryStats = async () => {
    try {
      const knownCategories = [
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

      const statsPromises = knownCategories.map(async (category) => {
        const { count } = await supabase
          .from("lead_pool")
          .select("*", { count: "exact", head: true })
          .eq("category", category);

        return { category, count: count || 0 };
      });

      const stats = await Promise.all(statsPromises);

      setCategoryStats(stats.filter((s) => s.count > 0).sort((a, b) => b.count - a.count));
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchLeadStats = async () => {
    try {
      // Get exact total count of all leads
      const { count: totalLeads } = await supabase.from("lead_pool").select("*", { count: "exact", head: true });

      // Get category count by querying each known category with exact count
      const knownCategories = [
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

      let categoryCount = 0;
      for (const cat of knownCategories) {
        const { count } = await supabase
          .from("lead_pool")
          .select("*", { count: "exact", head: true })
          .eq("category", cat);
        if (count && count > 0) categoryCount++;
      }

      const { count: totalWithEmail } = await supabase
        .from("lead_pool")
        .select("*", { count: "exact", head: true })
        .not("decision_maker_email", "is", null);

      const { count: totalWithContact } = await supabase
        .from("lead_pool")
        .select("*", { count: "exact", head: true })
        .not("decision_maker_name", "is", null);

      setLeadStats({
        totalLeads: totalLeads || 0,
        categoryCount,
        withEmail: totalWithEmail || 0,
        withContact: totalWithContact || 0,
      });
    } catch (error) {
      console.error("Error fetching lead stats:", error);
    }
  };

  // Fetch pending subscriptions count
  const fetchPendingSubscriptionCount = async () => {
    try {
      const { count } = await supabase
        .from("pending_subscriptions")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");

      setPendingSubscriptionCount(count || 0);
    } catch (error) {
      console.error("Error fetching pending subscription count:", error);
    }
  };

  // Fetch Users
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const response = await supabase.functions.invoke("admin-get-users", {
        body: {
          search: userSearchQuery || undefined,
          plan: planFilter !== "all" ? planFilter : undefined,
          limit: 2000,
          offset: 0,
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (response.error) throw response.error;

      setUsers(response.data.users || []);
      setTotalUsers(response.data.trueTotal || response.data.total || 0);
      setPaidUsersCount(response.data.paidUsersCount || 0);
      setPendingSubscriptionCount(response.data.pendingSubscriptionCount || 0);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      toast.error("Failed to fetch users");
    } finally {
      setUsersLoading(false);
    }
  };

  // Delete User
  const handleDeleteUser = async () => {
    if (!userToDelete) return;

    setIsDeletingUser(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const response = await supabase.functions.invoke("admin-delete-user", {
        body: { userId: userToDelete.id },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });

      if (response.error) throw response.error;

      toast.success(`User ${userToDelete.email} deleted successfully`);
      setUserToDelete(null);
      fetchUsers();
    } catch (error: any) {
      console.error("Error deleting user:", error);
      toast.error(error.message || "Failed to delete user");
    } finally {
      setIsDeletingUser(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && activeTab === "leads") {
      fetchLeads();
      fetchCategoryStats();
      fetchLeadStats();
      fetchLogoResetStats();
      fetchLogoEnrichStats();
    }
  }, [isAuthenticated, categoryFilter, regionFilter, activeTab]);

  useEffect(() => {
    if (isAuthenticated && activeTab === "users") {
      fetchUsers();
    }
  }, [isAuthenticated, activeTab, planFilter]);

  const handleSearch = () => {
    if (activeTab === "leads") {
      fetchLeads();
    } else if (activeTab === "users") {
      fetchUsers();
    }
  };

  // Export users as CSV
  const handleExportUsers = () => {
    if (users.length === 0) {
      toast.error("No users to export");
      return;
    }

    const headers = [
      "Name",
      "Email",
      "User ID",
      "Created Date",
      "Last Sign In",
      "Plan",
      "Status",
      "AI Credits Used",
      "AI Credits Limit",
      "Trial Status",
    ];
    const csvRows = [headers.join(",")];

    users.forEach((user) => {
      const row = [
        `"${(user.full_name || "N/A").replace(/"/g, '""')}"`,
        `"${user.email.replace(/"/g, '""')}"`,
        user.id,
        user.created_at ? format(new Date(user.created_at), "yyyy-MM-dd") : "N/A",
        user.last_sign_in_at ? format(new Date(user.last_sign_in_at), "yyyy-MM-dd HH:mm") : "Never",
        user.plan,
        user.access_status,
        user.ai_credits_used,
        user.ai_credits_limit,
        user.is_trial ? "Trial" : "No",
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `users-export-${format(new Date(), "yyyy-MM-dd")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Exported ${users.length} users`);
  };

  const handleDeleteLead = async (id: string) => {
    try {
      const { error } = await supabase.from("lead_pool").delete().eq("id", id);

      if (error) throw error;

      toast.success("Lead deleted");
      setLeads(leads.filter((l) => l.id !== id));
      setSelectedLeads((prev) => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
      fetchCategoryStats();
      fetchLeadStats();
    } catch (error) {
      toast.error("Failed to delete lead");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedLeads.size === 0) return;

    if (!confirm(`Delete ${selectedLeads.size} selected leads? This cannot be undone.`)) return;

    setIsDeleting(true);
    try {
      const { error } = await supabase.from("lead_pool").delete().in("id", Array.from(selectedLeads));

      if (error) throw error;

      toast.success(`Deleted ${selectedLeads.size} leads`);
      setSelectedLeads(new Set());
      fetchLeads();
      fetchCategoryStats();
      fetchLeadStats();
    } catch (error) {
      console.error("Error deleting leads:", error);
      toast.error("Failed to delete leads");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClearCategory = async (category: string) => {
    if (!confirm(`Delete all leads in "${category}"? This cannot be undone.`)) return;

    try {
      const { error } = await supabase.from("lead_pool").delete().eq("category", category);

      if (error) throw error;

      toast.success(`Deleted all ${category} leads`);
      setSelectedLeads(new Set());
      fetchLeads();
      fetchCategoryStats();
      fetchLeadStats();
    } catch (error) {
      toast.error("Failed to delete leads");
    }
  };

  // Handle AI-initiated bulk delete
  const handleAIDeleteLeads = async (ids: string[]) => {
    if (ids.length === 0) return;

    setIsDeleting(true);
    try {
      const { error } = await supabase.from("lead_pool").delete().in("id", ids);

      if (error) throw error;

      toast.success(`Deleted ${ids.length} leads via AI cleanup`);
      setSelectedLeads(new Set());
      fetchLeads();
      fetchCategoryStats();
      fetchLeadStats();
    } catch (error) {
      console.error("Error deleting leads:", error);
      toast.error("Failed to delete leads");
    } finally {
      setIsDeleting(false);
    }
  };

  // Clear selection when filters change
  useEffect(() => {
    setSelectedLeads(new Set());
  }, [categoryFilter, regionFilter, searchQuery]);

  // Fetch logo reset stats (counts of records with logo_url set)
  const fetchLogoResetStats = async () => {
    try {
      // Count leads with logo_url (not null)
      const { count: leadPoolWithLogos } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .not("logo_url", "is", null);

      // Count brands with logo_url (not null)
      const { count: brandsWithLogos } = await supabase
        .from("brands")
        .select("id", { count: "exact", head: true })
        .not("logo_url", "is", null);

      setLogoResetStats({
        leadPoolCount: leadPoolWithLogos || 0,
        brandsCount: brandsWithLogos || 0,
      });
    } catch (error) {
      console.error("Error fetching logo reset stats:", error);
    }
  };

  // Fetch logo enrichment stats
  const fetchLogoEnrichStats = async () => {
    try {
      // Count total leads
      const { count: totalLeads } = await supabase.from("lead_pool").select("id", { count: "exact", head: true });

      // Count leads with logo_url (enriched)
      const { count: enrichedLeads } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .not("logo_url", "is", null);

      // Count leads without logo_url but with website (pending)
      const { count: pendingLeads } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .is("logo_url", null)
        .not("website", "is", null);

      setLogoEnrichStats({
        total: totalLeads || 0,
        processed: enrichedLeads || 0,
        enriched: enrichedLeads || 0,
        failed: 0,
        pending: pendingLeads || 0,
      });
    } catch (error) {
      console.error("Error fetching logo enrich stats:", error);
    }
  };

  // Fetch lead enrichment stats (Logo.dev company data)
  const fetchLeadEnrichStats = async () => {
    try {
      // Count leads with website
      const { count: totalWithWebsite } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .not("website", "is", null);

      // Calculate cutoff for stale enrichments (7 days ago)
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      // Count enriched leads (fresh - within 7 days)
      const { count: freshEnriched } = await supabase
        .from("lead_enrichments")
        .select("id", { count: "exact", head: true })
        .gt("enriched_at", sevenDaysAgo);

      // Count stale enrichments (older than 7 days)
      const { count: staleEnriched } = await supabase
        .from("lead_enrichments")
        .select("id", { count: "exact", head: true })
        .lte("enriched_at", sevenDaysAgo);

      // Count total enrichments
      const { count: totalEnriched } = await supabase
        .from("lead_enrichments")
        .select("id", { count: "exact", head: true });

      const pending = (totalWithWebsite || 0) - (totalEnriched || 0);

      setLeadEnrichStats({
        total: totalWithWebsite || 0,
        enriched: freshEnriched || 0,
        pending: pending > 0 ? pending : 0,
        stale: staleEnriched || 0,
      });
    } catch (error) {
      console.error("Error fetching lead enrich stats:", error);
    }
  };

  // Enrich leads using batch edge function
  const handleEnrichLeads = async () => {
    setIsEnrichingLeads(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      let remaining = forceRefreshLeads ? leadEnrichStats.total : leadEnrichStats.pending + leadEnrichStats.stale;
      let totalEnriched = 0;
      let totalFailed = 0;
      let totalSkipped = 0;
      let batchCount = 0;
      const maxBatches = 100; // Safety limit

      // Process in batches until done
      while (remaining > 0 && batchCount < maxBatches) {
        batchCount++;

        const response = await supabase.functions.invoke("batch-enrich-leads", {
          body: {
            batchSize: 10, // Reduced batch size to avoid timeout
            delayMs: 1500,
            forceRefresh: forceRefreshLeads,
          },
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        });

        if (response.error) throw response.error;

        const { enriched, failed, skipped, remaining: newRemaining } = response.data;

        totalEnriched += enriched;
        totalFailed += failed;
        totalSkipped += skipped;
        remaining = newRemaining;

        setLeadEnrichStats((prev) => ({
          ...prev,
          enriched: prev.enriched + enriched,
          pending: remaining,
        }));

        // Only break if no progress was made AND no leads remaining
        if (enriched === 0 && failed === 0 && remaining === 0) {
          break;
        }

        // Continue if there are still remaining leads
        if (remaining > 0) {
          continue;
        }
      }

      if (totalEnriched > 0) {
        toast.success(`Enriched ${totalEnriched} leads! (${totalFailed} failed)`);
      } else if (totalSkipped > 0) {
        toast.info(`All leads already enriched (${totalSkipped} skipped)`);
      } else {
        toast.info("No leads to enrich");
      }

      // Refresh stats
      fetchLeadEnrichStats();
    } catch (error: any) {
      console.error("Error enriching leads:", error);
      toast.error(error.message || "Failed to enrich leads");
    } finally {
      setIsEnrichingLeads(false);
    }
  };

  // Enrich logos using edge function
  const handleEnrichLogos = async () => {
    setIsEnrichingLogos(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      let remaining = logoEnrichStats.pending;
      let totalEnriched = 0;
      let totalFailed = 0;

      // Process in batches until done
      while (remaining > 0) {
        const response = await supabase.functions.invoke("enrich-brand-logos", {
          body: { table: "lead_pool", batchSize: 50, validateLogos: true },
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        });

        if (response.error) throw response.error;

        const { enriched, failed, remaining: newRemaining } = response.data;

        totalEnriched += enriched;
        totalFailed += failed;
        remaining = newRemaining;

        setLogoEnrichStats((prev) => ({
          ...prev,
          processed: prev.total - remaining,
          enriched: totalEnriched,
          failed: totalFailed,
          pending: remaining,
        }));

        // If no progress was made, break to avoid infinite loop
        if (enriched === 0 && failed === 0) {
          break;
        }
      }

      if (totalEnriched > 0) {
        toast.success(`Enriched ${totalEnriched} logos! (${totalFailed} had no logo)`);
      } else {
        toast.info(`No logos could be enriched (${totalFailed} had no logo)`);
      }

      // Refresh stats
      fetchLogoEnrichStats();
      fetchLogoResetStats();
      fetchLeads();
    } catch (error: any) {
      console.error("Error enriching logos:", error);
      toast.error(error.message || "Failed to enrich logos");
    } finally {
      setIsEnrichingLogos(false);
    }
  };

  // Reset all logos to NULL (allows Brandfetch to take over)
  const handleResetAllLogos = async () => {
    setIsResettingLogos(true);
    try {
      // Reset lead_pool logos
      const { error: leadPoolError } = await supabase
        .from("lead_pool")
        .update({ logo_url: null })
        .not("logo_url", "is", null);

      if (leadPoolError) throw leadPoolError;

      // Reset brands logos
      const { error: brandsError } = await supabase
        .from("brands")
        .update({ logo_url: null })
        .not("logo_url", "is", null);

      if (brandsError) throw brandsError;

      const totalReset = logoResetStats.leadPoolCount + logoResetStats.brandsCount;
      toast.success(`Reset ${totalReset} logos! Brandfetch will now handle logo display.`);

      // Refresh stats
      fetchLogoResetStats();
      setShowResetLogosDialog(false);
    } catch (error: any) {
      console.error("Error resetting logos:", error);
      toast.error(error.message || "Failed to reset logos");
    } finally {
      setIsResettingLogos(false);
    }
  };

  // Fetch website enrichment stats
  const fetchWebsiteStats = async () => {
    try {
      const { count: withoutWebsites } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .is("website", null)
        .not("decision_maker_email", "is", null);

      const { count: totalWithEmail } = await supabase
        .from("lead_pool")
        .select("id", { count: "exact", head: true })
        .not("decision_maker_email", "is", null);

      setWebsiteEnrichStats((prev) => ({
        ...prev,
        total: totalWithEmail || 0,
        remaining: withoutWebsites || 0,
        processed: (totalWithEmail || 0) - (withoutWebsites || 0),
      }));
    } catch (error) {
      console.error("Error fetching website stats:", error);
    }
  };

  // Enrich brand websites with progress tracking
  const handleEnrichWebsites = async () => {
    setIsEnrichingWebsites(true);

    // Get initial count
    const { count: initialRemaining } = await supabase
      .from("lead_pool")
      .select("id", { count: "exact", head: true })
      .is("website", null)
      .not("decision_maker_email", "is", null);

    const { count: totalWithEmail } = await supabase
      .from("lead_pool")
      .select("id", { count: "exact", head: true })
      .not("decision_maker_email", "is", null);

    const total = totalWithEmail || 0;
    let remaining = initialRemaining || 0;
    let totalEnriched = 0;
    let totalSkipped = 0;

    setWebsiteEnrichStats({
      total,
      processed: total - remaining,
      enriched: 0,
      skipped: 0,
      remaining,
    });

    if (remaining === 0) {
      toast.info("All leads with emails already have websites!");
      setIsEnrichingWebsites(false);
      return;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const batchSize = 100; // Larger batches since this is fast (no API calls)

      // Process in batches until done
      while (remaining > 0) {
        const response = await supabase.functions.invoke("enrich-brand-websites", {
          body: { batchSize },
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        });

        if (response.error) throw response.error;

        const { enriched, skipped, remaining: newRemaining } = response.data;

        totalEnriched += enriched;
        totalSkipped += skipped;
        remaining = newRemaining;

        setWebsiteEnrichStats({
          total,
          processed: total - remaining,
          enriched: totalEnriched,
          skipped: totalSkipped,
          remaining,
        });

        // If no progress was made, break to avoid infinite loop
        if (enriched === 0 && skipped === 0) {
          break;
        }
      }

      if (totalEnriched > 0) {
        toast.success(`Enriched ${totalEnriched} leads with websites! (${totalSkipped} skipped - personal emails)`);
      } else {
        toast.info("No websites could be derived (all personal emails).");
      }
    } catch (error: any) {
      console.error("Error enriching websites:", error);
      toast.error(error.message || "Failed to enrich websites");
    } finally {
      setIsEnrichingWebsites(false);
      fetchWebsiteStats();
    }
  };

  // Fetch website stats and lead enrich stats when leads tab is active
  useEffect(() => {
    if (isAuthenticated && activeTab === "leads") {
      fetchWebsiteStats();
      fetchLeadEnrichStats();
    }
  }, [isAuthenticated, activeTab]);

  const getPlanBadgeVariant = (plan: string): "default" | "secondary" | "outline" | "destructive" => {
    switch (plan) {
      case "pro":
        return "default"; // Orange styling applied via className
      case "growth":
        return "default"; // Green styling applied via className
      default:
        return "outline";
    }
  };

  const getPlanBadgeClassName = (plan: string) => {
    switch (plan) {
      case "pro":
        return "bg-orange-500 hover:bg-orange-600 text-white";
      case "growth":
        return "bg-green-500 hover:bg-green-600 text-white";
      default:
        return "";
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return format(new Date(dateStr), "MMM d, yyyy");
    } catch {
      return "-";
    }
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return format(new Date(dateStr), "MMM d, yyyy h:mm a");
    } catch {
      return "-";
    }
  };

  // Fetch audit logs
  const fetchAuditLogs = async () => {
    setAuditLogsLoading(true);
    try {
      const { data, error } = await supabase
        .from("admin_actions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      setAuditLogs(data || []);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      toast.error("Failed to fetch audit logs");
    } finally {
      setAuditLogsLoading(false);
    }
  };

  // Fetch audit logs when switching to audit tab
  useEffect(() => {
    if (activeTab === "audit") {
      fetchAuditLogs();
    }
  }, [activeTab]);

  if (isCheckingAuth) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isAuthenticated) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="h-5 w-5" />
                Access Denied
              </CardTitle>
              <CardDescription>You don't have admin privileges to access this page.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" variant="outline" onClick={() => navigate("/brands")}>
                Go to Brands
              </Button>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 pb-20 md:pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Shield className="h-6 w-6 text-primary" />
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground">Manage users and lead pool data</p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            <TabsList className="inline-flex w-max sm:w-full sm:max-w-5xl gap-1">
              {(userRole === "super_admin" || userRole === "admin") && (
                <TabsTrigger value="users" className="flex items-center gap-2 whitespace-nowrap">
                  <Users className="h-4 w-4" />
                  Users
                </TabsTrigger>
              )}
              {(userRole === "super_admin" || userRole === "admin") && (
                <TabsTrigger value="leads" className="flex items-center gap-2 whitespace-nowrap">
                  <Database className="h-4 w-4" />
                  Lead Pool
                </TabsTrigger>
              )}
              {(userRole === "super_admin" || userRole === "admin") && (
                <TabsTrigger value="requests" className="flex items-center gap-2 whitespace-nowrap">
                  <MessageSquarePlus className="h-4 w-4" />
                  Requests
                </TabsTrigger>
              )}
              {(userRole === "super_admin" || userRole === "admin") && (
                <TabsTrigger value="refunds" className="flex items-center gap-2 whitespace-nowrap">
                  <Receipt className="h-4 w-4" />
                  Refunds
                </TabsTrigger>
              )}
              <TabsTrigger value="blog" className="flex items-center gap-2 whitespace-nowrap">
                <PenSquare className="h-4 w-4" />
                Blog
              </TabsTrigger>
              {(userRole === "super_admin" || userRole === "admin") && (
                <TabsTrigger value="audit" className="flex items-center gap-2 whitespace-nowrap">
                  <History className="h-4 w-4" />
                  Audit Logs
                </TabsTrigger>
              )}
              {userRole === "super_admin" && (
                <TabsTrigger value="admins" className="flex items-center gap-2 whitespace-nowrap">
                  <ShieldCheck className="h-4 w-4" />
                  Admins
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-primary/10">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Users</p>
                      <p className="text-2xl font-bold">{totalUsers}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-green-500/10">
                      <CreditCard className="h-6 w-6 text-green-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Paid Users</p>
                      <p className="text-2xl font-bold">{paidUsersCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-blue-500/10">
                      <Clock className="h-6 w-6 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Pending Subscription</p>
                      <p className="text-2xl font-bold">{pendingSubscriptionCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-purple-500/10">
                      <Zap className="h-6 w-6 text-purple-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total AI Credits Used</p>
                      <p className="text-2xl font-bold">{users.reduce((sum, u) => sum + u.ai_credits_used, 0)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Users Table */}
            <Card>
              <CardHeader>
                <CardTitle>All Users</CardTitle>
                <div className="flex flex-wrap gap-4 mt-4">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <Input
                      placeholder="Search by email or name..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    />
                    <Button variant="outline" size="icon" onClick={handleSearch}>
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                  <Select value={planFilter} onValueChange={setPlanFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder="Plan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Plans</SelectItem>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="growth">Growth</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" onClick={fetchUsers} disabled={usersLoading}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${usersLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowCreditVerifyDialog(true)}
                    className="text-green-600 border-green-200 hover:bg-green-50"
                  >
                    <Zap className="h-4 w-4 mr-2" />
                    Verify Credits
                  </Button>
                  <Button variant="outline" onClick={handleExportUsers} disabled={users.length === 0 || usersLoading}>
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>User ID</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Last Sign In</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>AI Credits</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[80px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{user.full_name || "N/A"}</p>
                              <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs">{user.id.substring(0, 8)}...</TableCell>
                          <TableCell className="text-sm">{formatDate(user.created_at)}</TableCell>
                          <TableCell className="text-sm">{formatDateTime(user.last_sign_in_at)}</TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <Badge
                                variant={getPlanBadgeVariant(user.plan)}
                                className={getPlanBadgeClassName(user.plan)}
                              >
                                {user.plan}
                              </Badge>
                              {user.is_trial && (
                                <Badge variant="outline" className="text-xs">
                                  Trial
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <span className="font-medium">{user.ai_credits_used}</span>
                              <span className="text-muted-foreground">/{user.ai_credits_limit}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={user.access_status === "active" ? "default" : "secondary"}
                              className="text-xs"
                            >
                              {user.access_status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {/* View user details */}
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" onClick={() => setUserToView(user)}>
                                      <Eye className="h-4 w-4 text-primary" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>View profile details</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              {/* Edit subscription */}
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" onClick={() => setUserToEdit(user)}>
                                      <PenSquare className="h-4 w-4 text-green-500" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Edit subscription</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" onClick={() => setUserToSync(user)}>
                                      <CreditCard className="h-4 w-4 text-blue-500" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Sync subscription with Stripe</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                              {/* Reset user - super_admin only */}
                              {userRole === "super_admin" && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setUserToReset(user)}
                                        disabled={user.id === currentAdminId}
                                        className={user.id === currentAdminId ? "opacity-50 cursor-not-allowed" : ""}
                                      >
                                        <RefreshCw className="h-4 w-4 text-orange-500" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {user.id === currentAdminId ? "Cannot reset your own account" : "Reset user data"}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                              {/* Delete user - super_admin only */}
                              {userRole === "super_admin" && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setUserToDelete(user)}
                                        disabled={user.id === currentAdminId}
                                        className={user.id === currentAdminId ? "opacity-50 cursor-not-allowed" : ""}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {user.id === currentAdminId ? "Cannot delete your own account" : "Delete user"}
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {users.length === 0 && !usersLoading && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            No users found.
                          </TableCell>
                        </TableRow>
                      )}
                      {usersLoading && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8">
                            <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Lead Pool Tab */}
          <TabsContent value="leads" className="space-y-4">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-primary/10">
                      <Database className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Leads</p>
                      <p className="text-2xl font-bold">{leadStats.totalLeads}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-secondary/10">
                      <Tag className="h-6 w-6 text-secondary-foreground" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Categories</p>
                      <p className="text-2xl font-bold">{leadStats.categoryCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-green-500/10">
                      <Globe className="h-6 w-6 text-green-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">With Email</p>
                      <p className="text-2xl font-bold">{leadStats.withEmail}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-orange-500/10">
                      <Users className="h-6 w-6 text-orange-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">With Contact</p>
                      <p className="text-2xl font-bold">{leadStats.withContact}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Upload & Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Lead Pool Management</CardTitle>
                <CardDescription>Import leads from CSV files or manage existing leads.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-4">
                  {userRole === "super_admin" && (
                    <>
                      <Button onClick={() => navigate("/admin/import-leads")}>
                        <FileUp className="h-4 w-4 mr-2" />
                        Import Leads
                      </Button>
                      <Button onClick={() => setShowAddLeadDialog(true)} variant="outline">
                        <UserPlus className="h-4 w-4 mr-2" />
                        Add Lead
                      </Button>
                    </>
                  )}

                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      onClick={handleEnrichWebsites}
                      disabled={isEnrichingWebsites || isResettingLogos}
                    >
                      {isEnrichingWebsites ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Enriching...
                        </>
                      ) : (
                        <>
                          <Globe className="h-4 w-4 mr-2" />
                          Enrich Websites ({websiteEnrichStats.remaining} pending)
                        </>
                      )}
                    </Button>

                    {isEnrichingWebsites && websiteEnrichStats.total > 0 && (
                      <div className="flex items-center gap-2 min-w-[200px]">
                        <Progress
                          value={(websiteEnrichStats.processed / websiteEnrichStats.total) * 100}
                          className="h-2 flex-1"
                        />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {websiteEnrichStats.processed}/{websiteEnrichStats.total}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      onClick={handleEnrichLogos}
                      disabled={
                        isEnrichingLogos || isResettingLogos || isEnrichingWebsites || logoEnrichStats.pending === 0
                      }
                      className="text-primary border-primary/20 hover:bg-primary/5"
                    >
                      {isEnrichingLogos ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Enriching Logos...
                        </>
                      ) : (
                        <>
                          <Image className="h-4 w-4 mr-2" />
                          Enrich Logos ({logoEnrichStats.pending} pending)
                        </>
                      )}
                    </Button>

                    {isEnrichingLogos && logoEnrichStats.total > 0 && (
                      <div className="flex items-center gap-2 min-w-[200px]">
                        <Progress
                          value={(logoEnrichStats.processed / logoEnrichStats.total) * 100}
                          className="h-2 flex-1"
                        />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {logoEnrichStats.enriched} enriched
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      onClick={handleEnrichLeads}
                      disabled={
                        isEnrichingLeads ||
                        isResettingLogos ||
                        isEnrichingWebsites ||
                        isEnrichingLogos ||
                        (leadEnrichStats.pending === 0 && leadEnrichStats.stale === 0 && !forceRefreshLeads)
                      }
                      className="text-purple-600 border-purple-200 hover:bg-purple-50"
                    >
                      {isEnrichingLeads ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Enriching Data...
                        </>
                      ) : (
                        <>
                          <Zap className="h-4 w-4 mr-2" />
                          Enrich Company Data ({leadEnrichStats.pending + leadEnrichStats.stale} pending)
                        </>
                      )}
                    </Button>

                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="forceRefresh"
                        checked={forceRefreshLeads}
                        onCheckedChange={(checked) => setForceRefreshLeads(checked as boolean)}
                        disabled={isEnrichingLeads}
                      />
                      <label htmlFor="forceRefresh" className="text-xs text-muted-foreground cursor-pointer">
                        Force refresh
                      </label>
                    </div>

                    {isEnrichingLeads && leadEnrichStats.total > 0 && (
                      <div className="flex items-center gap-2 min-w-[200px]">
                        <Progress
                          value={(leadEnrichStats.enriched / leadEnrichStats.total) * 100}
                          className="h-2 flex-1"
                        />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {leadEnrichStats.enriched} enriched
                        </span>
                      </div>
                    )}
                  </div>

                  <Button
                    variant="outline"
                    onClick={() => setShowResetLogosDialog(true)}
                    disabled={
                      isResettingLogos ||
                      isEnrichingWebsites ||
                      isEnrichingLogos ||
                      (logoResetStats.leadPoolCount === 0 && logoResetStats.brandsCount === 0)
                    }
                    className="text-orange-600 border-orange-200 hover:bg-orange-50"
                  >
                    <Image className="h-4 w-4 mr-2" />
                    Reset All Logos ({logoResetStats.leadPoolCount + logoResetStats.brandsCount})
                  </Button>

                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <Input
                      placeholder="Search leads..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    />
                    <Button variant="outline" size="icon" onClick={handleSearch}>
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>

                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={regionFilter} onValueChange={setRegionFilter}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Region" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Regions</SelectItem>
                      {regions.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button variant="outline" onClick={fetchLeads} disabled={isLoading}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Category Stats */}
            {categoryStats.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Leads by Category</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {categoryStats.map((stat) => (
                      <div key={stat.category} className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-md">
                        <Badge variant="outline">{stat.category}</Badge>
                        <span className="text-sm font-medium">{stat.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Leads Table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>
                  {categoryFilter === "all" ? "All Leads" : categoryFilter} (
                  {categoryFilter === "all" && regionFilter === "all" ? leadStats.totalLeads : leads.length})
                </CardTitle>
                {selectedLeads.size > 0 && (
                  <Button variant="destructive" onClick={handleBulkDelete} disabled={isDeleting}>
                    {isDeleting ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete Selected ({selectedLeads.size})
                      </>
                    )}
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">
                          <Checkbox
                            checked={selectedLeads.size === leads.length && leads.length > 0}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedLeads(new Set(leads.map((l) => l.id)));
                              } else {
                                setSelectedLeads(new Set());
                              }
                            }}
                          />
                        </TableHead>
                        <TableHead className="w-[60px]">Logo</TableHead>
                        <TableHead>Brand Name</TableHead>
                        <TableHead>Website</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Region</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {leads.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedLeads.has(lead.id)}
                              onCheckedChange={(checked) => {
                                const newSet = new Set(selectedLeads);
                                if (checked) {
                                  newSet.add(lead.id);
                                } else {
                                  newSet.delete(lead.id);
                                }
                                setSelectedLeads(newSet);
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <BrandLogo
                              logoUrl={lead.logo_url}
                              name={lead.name}
                              website={lead.website}
                              size="sm"
                              showStatus
                            />
                          </TableCell>
                          <TableCell className="font-medium">{lead.name}</TableCell>
                          <TableCell className="text-sm">
                            {lead.website ? (
                              <a
                                href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover:underline"
                              >
                                {lead.website.replace(/^https?:\/\//, "")}
                              </a>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{lead.category}</Badge>
                          </TableCell>
                          <TableCell>
                            {lead.decision_maker_name && (
                              <div className="text-sm">
                                <p>{lead.decision_maker_name}</p>
                                {lead.decision_maker_title && (
                                  <p className="text-muted-foreground">{lead.decision_maker_title}</p>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">{lead.decision_maker_email || "-"}</TableCell>
                          <TableCell className="text-sm">{lead.region || "Global"}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="icon" onClick={() => setLeadToEdit(lead)}>
                                <PenSquare className="h-4 w-4 text-primary" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteLead(lead.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {leads.length === 0 && !isLoading && (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                            No leads found. Click "Import Leads" to get started.
                          </TableCell>
                        </TableRow>
                      )}
                      {isLoading && (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8">
                            <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Brand Requests Tab */}
          <TabsContent value="requests" className="space-y-4">
            <BrandRequestsTab />
          </TabsContent>

          {/* Credit Refunds Tab */}
          <TabsContent value="refunds" className="space-y-4">
            <CreditRefundsTab currentAdminId={currentAdminId} />
          </TabsContent>

          {/* Blog Tab */}
          <TabsContent value="blog" className="space-y-6">
            <BabyLoveSyncButton />

            <Tabs defaultValue="posts" className="space-y-4">
              <TabsList>
                <TabsTrigger value="posts">Posts</TabsTrigger>
                <TabsTrigger value="categories">Categories</TabsTrigger>
                <TabsTrigger value="comments">Comments</TabsTrigger>
              </TabsList>

              <TabsContent value="posts">
                <AdminBlogPosts />
              </TabsContent>

              <TabsContent value="categories">
                <AdminBlogCategories />
              </TabsContent>

              <TabsContent value="comments">
                <AdminBlogComments />
              </TabsContent>
            </Tabs>
          </TabsContent>

          {/* Audit Logs Tab */}
          <TabsContent value="audit" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <History className="h-5 w-5" />
                      Admin Actions Audit Log
                    </CardTitle>
                    <CardDescription>
                      View all admin actions: user deletions, resets, role changes, and CSV imports
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={fetchAuditLogs} disabled={auditLogsLoading}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${auditLogsLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Action</TableHead>
                        <TableHead>Admin</TableHead>
                        <TableHead>Target User</TableHead>
                        <TableHead>Deleted Records</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {auditLogs.map((log) => {
                        const details = log.details as { admin_email?: string; target_user_name?: string } | null;
                        const deletedCounts = log.deleted_counts as Record<string, number> | null;
                        const totalDeleted = deletedCounts
                          ? Object.values(deletedCounts).reduce((sum, val) => sum + (val || 0), 0)
                          : 0;

                        return (
                          <TableRow key={log.id}>
                            <TableCell className="text-sm">{formatDateTime(log.created_at)}</TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  log.action_type === "USER_RESET" || log.action_type === "USER_DELETED"
                                    ? "destructive"
                                    : log.action_type === "ADMIN_ROLE_ADDED" || log.action_type === "ADMIN_ROLE_REMOVED"
                                      ? "secondary"
                                      : log.action_type === "LEAD_CSV_IMPORT"
                                        ? "outline"
                                        : "default"
                                }
                              >
                                {log.action_type.replace(/_/g, " ")}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <p className="font-medium">{details?.admin_email || "Unknown"}</p>
                                <p className="text-muted-foreground font-mono text-xs">
                                  {log.admin_user_id.substring(0, 8)}...
                                </p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <p className="font-medium">{log.target_user_email || "Unknown"}</p>
                                <p className="text-muted-foreground">{details?.target_user_name || ""}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge variant="secondary" className="cursor-help">
                                      {totalDeleted} records
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs">
                                    {deletedCounts ? (
                                      <div className="space-y-1 text-xs">
                                        {Object.entries(deletedCounts).map(([key, value]) => (
                                          <div key={key} className="flex justify-between gap-4">
                                            <span className="capitalize">{key.replace(/([A-Z])/g, " $1").trim()}:</span>
                                            <span className="font-medium">{value}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <span>No details available</span>
                                    )}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                              {log.reason || "-"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {auditLogs.length === 0 && !auditLogsLoading && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No audit logs found.
                          </TableCell>
                        </TableRow>
                      )}
                      {auditLogsLoading && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8">
                            <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Admins Tab - super_admin only */}
          {userRole === "super_admin" && (
            <TabsContent value="admins" className="space-y-4">
              <AdminRolesManagement currentUserId={currentAdminId || ""} />
            </TabsContent>
          )}
        </Tabs>

        {/* Lead Pool AI Chat - only visible on leads tab */}
        {activeTab === "leads" && (
          <LeadPoolChat
            onDeleteLeads={handleAIDeleteLeads}
            onRefresh={() => {
              fetchLeads();
              fetchCategoryStats();
              fetchLeadStats();
            }}
          />
        )}
      </div>

      {/* Delete User Confirmation Dialog */}
      <AlertDialog open={!!userToDelete} onOpenChange={() => setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User Account</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Are you sure you want to permanently delete <strong>{userToDelete?.email}</strong>?
              </p>
              <p className="text-destructive font-medium">
                This will delete all their data including campaigns, deals, invoices, and cannot be undone.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingUser}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              disabled={isDeletingUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeletingUser ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete User"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset User Data Dialog */}
      <ResetUserDialog
        open={!!userToReset}
        onOpenChange={() => setUserToReset(null)}
        user={userToReset}
        onResetComplete={() => {
          fetchUsers();
        }}
      />

      {/* Edit Subscription Dialog */}
      <EditSubscriptionDialog
        open={!!userToEdit}
        onOpenChange={() => setUserToEdit(null)}
        user={userToEdit}
        onSaveComplete={() => {
          fetchUsers();
        }}
      />

      {/* Sync Subscription Dialog */}
      <SyncSubscriptionDialog
        open={!!userToSync}
        onOpenChange={() => setUserToSync(null)}
        user={userToSync}
        onSyncComplete={() => {
          fetchUsers();
        }}
      />

      {/* Verify Credit Purchase Dialog */}
      <VerifyCreditPurchaseDialog
        open={showCreditVerifyDialog}
        onOpenChange={setShowCreditVerifyDialog}
        onVerifyComplete={() => {
          fetchUsers();
        }}
      />

      {/* Edit Lead Dialog */}
      <EditLeadDialog
        open={!!leadToEdit}
        onOpenChange={(open) => !open && setLeadToEdit(null)}
        lead={leadToEdit}
        onSuccess={() => {
          setLeadToEdit(null);
          fetchLeads();
          fetchCategoryStats();
          fetchLeadStats();
        }}
      />

      {/* Add Lead Dialog */}
      <AddLeadDialog
        open={showAddLeadDialog}
        onOpenChange={setShowAddLeadDialog}
        onSuccess={() => {
          setShowAddLeadDialog(false);
          fetchLeads();
          fetchCategoryStats();
          fetchLeadStats();
        }}
      />

      {/* Reset All Logos Confirmation Dialog */}
      <AlertDialog open={showResetLogosDialog} onOpenChange={setShowResetLogosDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset All Logos?</AlertDialogTitle>
            <AlertDialogDescription>
              This will clear all stored logo URLs from the database:
              <br />
              <br />
              <strong>{logoResetStats.leadPoolCount}</strong> lead pool logos
              <br />
              <strong>{logoResetStats.brandsCount}</strong> campaign brand logos
              <br />
              <br />
              After reset, logos will be loaded dynamically using Brandfetch as the primary provider. This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isResettingLogos}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleResetAllLogos}
              disabled={isResettingLogos}
              className="bg-orange-600 text-white hover:bg-orange-700"
            >
              {isResettingLogos ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Resetting...
                </>
              ) : (
                "Reset All Logos"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* User Detail Dialog */}
      <UserDetailDialog user={userToView} open={!!userToView} onOpenChange={(open) => !open && setUserToView(null)} />
    </DashboardLayout>
  );
};

export default Admin;
