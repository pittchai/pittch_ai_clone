import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type AdminRole = 'super_admin' | 'admin' | 'blogger';

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[MANAGE-ADMIN-ROLES] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the user from the auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !callerUser) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    logStep("User authenticated", { userId: callerUser.id, email: callerUser.email });

    // Parse request body
    const body = await req.json().catch(() => ({}));
    const { action, email, role } = body as { action: string; email?: string; role?: AdminRole };

    logStep("Request received", { action, email, role });

    // For list action, allow super_admin, admin, or blogger (they all can see the admin list)
    if (action === "list") {
      // Check if user has any admin role
      const { data: hasAnyRole } = await supabase.rpc("has_any_admin_role", {
        _user_id: callerUser.id,
      });

      if (!hasAnyRole) {
        return new Response(JSON.stringify({ error: "Forbidden - Admin access required" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get all users with admin roles
      const { data: adminRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role, created_at")
        .in("role", ["super_admin", "admin", "blogger"])
        .order("created_at", { ascending: true });

      if (rolesError) {
        logStep("Error fetching roles", rolesError);
        throw rolesError;
      }

      // Get user details for each admin
      const userIds = adminRoles?.map(r => r.user_id) || [];
      
      // Get auth users
      const { data: authUsers } = await supabase.auth.admin.listUsers();
      const authUsersMap = new Map(
        authUsers?.users?.map(u => [u.id, { email: u.email, created_at: u.created_at }]) || []
      );

      // Get profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds);
      
      const profilesMap = new Map(
        profiles?.map(p => [p.id, { full_name: p.full_name, email: p.email }]) || []
      );

      const admins = adminRoles?.map(r => {
        const authUser = authUsersMap.get(r.user_id);
        const profile = profilesMap.get(r.user_id);
        return {
          user_id: r.user_id,
          role: r.role,
          email: profile?.email || authUser?.email || "Unknown",
          full_name: profile?.full_name || null,
          created_at: r.created_at,
        };
      }) || [];

      logStep("Returning admin list", { count: admins.length });

      return new Response(JSON.stringify({ admins }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For add/remove actions, only super_admin is allowed
    const { data: isSuperAdmin } = await supabase.rpc("has_role", {
      _user_id: callerUser.id,
      _role: "super_admin",
    });

    if (!isSuperAdmin) {
      logStep("Access denied - not super_admin", { userId: callerUser.id });
      return new Response(JSON.stringify({ error: "Forbidden - Super Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "add") {
      if (!email || !role) {
        return new Response(JSON.stringify({ error: "Email and role are required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!["admin", "blogger"].includes(role)) {
        return new Response(JSON.stringify({ error: "Invalid role. Must be 'admin' or 'blogger'" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find user by email
      const { data: authUsers } = await supabase.auth.admin.listUsers();
      const targetUser = authUsers?.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());

      if (!targetUser) {
        return new Response(JSON.stringify({ error: `User not found with email: ${email}` }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check if user already has any admin role
      const { data: existingRoles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", targetUser.id)
        .in("role", ["super_admin", "admin", "blogger"]);

      if (existingRoles && existingRoles.length > 0) {
        const existingRole = existingRoles[0].role;
        return new Response(JSON.stringify({ 
          error: `User already has role: ${existingRole}` 
        }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Add the role
      const { error: insertError } = await supabase
        .from("user_roles")
        .insert({ user_id: targetUser.id, role: role });

      if (insertError) {
        logStep("Error inserting role", insertError);
        throw insertError;
      }

      // Log the action
      await supabase.from("admin_actions").insert({
        action_type: "ADMIN_ROLE_ADDED",
        admin_user_id: callerUser.id,
        target_user_id: targetUser.id,
        target_user_email: email,
        details: { role, added_by: callerUser.email },
      });

      logStep("Role added successfully", { targetUser: email, role });

      return new Response(JSON.stringify({ 
        success: true, 
        message: `Added ${role} role to ${email}` 
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "remove") {
      const { userId } = body as { userId?: string };
      
      if (!userId) {
        return new Response(JSON.stringify({ error: "userId is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Prevent removing your own super_admin role
      if (userId === callerUser.id) {
        return new Response(JSON.stringify({ error: "Cannot remove your own admin role" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get the user's current role before removing
      const { data: currentRole } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .in("role", ["super_admin", "admin", "blogger"])
        .single();

      if (!currentRole) {
        return new Response(JSON.stringify({ error: "User does not have an admin role" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Prevent removing other super_admins
      if (currentRole.role === "super_admin") {
        return new Response(JSON.stringify({ error: "Cannot remove a super_admin role" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get target user email for logging
      const { data: authUsers } = await supabase.auth.admin.listUsers();
      const targetUser = authUsers?.users?.find(u => u.id === userId);

      // Remove the role
      const { error: deleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .in("role", ["admin", "blogger"]);

      if (deleteError) {
        logStep("Error deleting role", deleteError);
        throw deleteError;
      }

      // Log the action
      await supabase.from("admin_actions").insert({
        action_type: "ADMIN_ROLE_REMOVED",
        admin_user_id: callerUser.id,
        target_user_id: userId,
        target_user_email: targetUser?.email || "Unknown",
        details: { previous_role: currentRole.role, removed_by: callerUser.email },
      });

      logStep("Role removed successfully", { targetUser: userId, previousRole: currentRole.role });

      return new Response(JSON.stringify({ 
        success: true, 
        message: `Removed admin role from user` 
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action. Use 'list', 'add', or 'remove'" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
