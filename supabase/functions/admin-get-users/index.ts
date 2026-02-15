import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get the user from the auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if user has any admin role (super_admin or admin can view users)
    const { data: isSuperAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: user.id,
      _role: "super_admin",
    });

    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });

    if (!isSuperAdmin && !isAdmin) {
      console.log("Admin check failed - user has neither super_admin nor admin role");
      return new Response(JSON.stringify({ error: "Forbidden - Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse request body for filters
    const body = await req.json().catch(() => ({}));
    const { search, plan, limit = 100, offset = 0 } = body;

    console.log("Admin fetching users with filters:", { search, plan, limit, offset });

    // Get all users from auth.users using admin API
    const { data: authUsers, error: usersError } = await supabaseAdmin.auth.admin.listUsers({
      perPage: 1000,
    });

    if (usersError) {
      console.error("Error fetching auth users:", usersError);
      throw usersError;
    }

    // Get profiles with subscriptions - include all onboarding fields
    let query = supabaseAdmin
      .from("profiles")
      .select(`
        id,
        full_name,
        email,
        last_sign_in_at,
        created_at,
        gender,
        creator_type,
        categories,
        follower_count,
        ugc_experience_level,
        ugc_revenue_goal,
        ugc_blocker,
        ugc_pitch_method,
        onboarding_completed,
        onboarding_step,
        utm_source,
        utm_medium,
        utm_campaign,
        utm_content,
        utm_term,
        referrer_url,
        landing_page
      `)
      .order("created_at", { ascending: false });

    if (search) {
      query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
    }

    const { data: profiles, error: profilesError } = await query;

    if (profilesError) {
      console.error("Error fetching profiles:", profilesError);
      throw profilesError;
    }

    // Get true total counts (bypassing pagination)
    const { count: trueTotal } = await supabaseAdmin
      .from("profiles")
      .select("*", { count: "exact", head: true });

    // Get paid users count (Growth + Pro plans, regardless of status)
    const { count: paidCount } = await supabaseAdmin
      .from("subscriptions")
      .select("*", { count: "exact", head: true })
      .in("plan", ["growth", "pro"]);

    // Get pending subscription users count (only for users with profiles - excludes orphaned records)
    // First get all pending subscription user_ids, then count those that have profiles
    const { data: pendingSubs } = await supabaseAdmin
      .from("subscriptions")
      .select("user_id")
      .eq("access_status", "pending_subscription");
    
    const pendingUserIds = pendingSubs?.map(s => s.user_id) || [];
    
    let pendingSubCount = 0;
    if (pendingUserIds.length > 0) {
      const { count } = await supabaseAdmin
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .in("id", pendingUserIds);
      pendingSubCount = count || 0;
    }

    // Get subscriptions separately
    let subsQuery = supabaseAdmin
      .from("subscriptions")
      .select("*");

    if (plan && plan !== "all") {
      subsQuery = subsQuery.eq("plan", plan);
    }

    const { data: subscriptions, error: subsError } = await subsQuery;

    if (subsError) {
      console.error("Error fetching subscriptions:", subsError);
      throw subsError;
    }

    // Create a map of subscriptions by user_id
    const subsMap = new Map();
    subscriptions?.forEach((sub) => {
      subsMap.set(sub.user_id, sub);
    });

    // Create a map of auth users by id
    const authUsersMap = new Map();
    authUsers?.users?.forEach((authUser) => {
      authUsersMap.set(authUser.id, authUser);
    });

    // Combine profile data with subscription and auth data
    const users = profiles?.map((profile) => {
      const subscription = subsMap.get(profile.id);
      const authUser = authUsersMap.get(profile.id);
      
      return {
        id: profile.id,
        email: profile.email || authUser?.email || "N/A",
        full_name: profile.full_name,
        created_at: authUser?.created_at || profile.created_at,
        last_sign_in_at: authUser?.last_sign_in_at || profile.last_sign_in_at,
        plan: subscription?.plan || "free",
        status: subscription?.status || "unknown",
        access_status: subscription?.access_status || "unknown",
        is_trial: subscription?.is_trial || false,
        trial_ends_at: subscription?.trial_ends_at,
        ai_credits_used: subscription?.ai_credits_used || 0,
        ai_credits_limit: subscription?.ai_credits_limit || 0,
        emails_used: subscription?.emails_used || 0,
        emails_limit: subscription?.emails_limit || 0,
        contacts_used: subscription?.contacts_used || 0,
        contacts_limit: subscription?.contacts_limit || 0,
        unlocks_used: subscription?.unlocks_used || 0,
        unlocks_limit: subscription?.unlocks_limit || 0,
        stripe_customer_id: subscription?.stripe_customer_id,
        // Onboarding profile fields
        gender: profile.gender,
        creator_type: profile.creator_type,
        categories: profile.categories,
        follower_count: profile.follower_count,
        ugc_experience_level: profile.ugc_experience_level,
        ugc_revenue_goal: profile.ugc_revenue_goal,
        ugc_blocker: profile.ugc_blocker,
        ugc_pitch_method: profile.ugc_pitch_method,
        onboarding_completed: profile.onboarding_completed,
        onboarding_step: profile.onboarding_step,
        // UTM tracking fields
        utm_source: profile.utm_source,
        utm_medium: profile.utm_medium,
        utm_campaign: profile.utm_campaign,
        utm_content: profile.utm_content,
        utm_term: profile.utm_term,
        referrer_url: profile.referrer_url,
        landing_page: profile.landing_page,
      };
    }) || [];

    // Filter by plan if specified (after combining data)
    let filteredUsers = users;
    if (plan && plan !== "all") {
      filteredUsers = users.filter((u) => u.plan === plan);
    }

    // Apply pagination
    const paginatedUsers = filteredUsers.slice(offset, offset + limit);

    console.log(`Returning ${paginatedUsers.length} users out of ${filteredUsers.length} total`);

    return new Response(
      JSON.stringify({
        users: paginatedUsers,
        total: filteredUsers.length,
        trueTotal: trueTotal || 0,
        paidUsersCount: paidCount || 0,
        pendingSubscriptionCount: pendingSubCount || 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error in admin-get-users:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
