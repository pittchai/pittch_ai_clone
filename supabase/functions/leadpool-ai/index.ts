import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are a Lead Pool Data Assistant for an admin panel. Your job is to help admins analyze and clean their lead database.

The lead_pool table has these columns:
- id (uuid)
- name (text) - company/brand name
- website (text, nullable)
- category (text) - e.g., "Beauty & Cosmetics", "Fashion & Apparel", "Tech & Gaming"
- decision_maker_name (text, nullable)
- decision_maker_title (text, nullable)
- decision_maker_email (text, nullable)
- region (text, nullable) - e.g., "Global", "North America", "Europe"
- source (text, nullable)
- created_at (timestamp)
- logo_url (text, nullable)

When users ask questions, determine the intent and respond with a JSON object containing:
1. "query_type": one of "duplicates", "missing_data", "analytics", "search", "data_quality", "special_characters", "general"
2. "sql": the SQL query to execute (SELECT only, no modifications)
3. "explanation": a brief explanation of what you're looking for
4. "action_suggestion": any suggested follow-up action (optional)

IMPORTANT RULES:
- Only generate SELECT queries, never INSERT, UPDATE, DELETE
- Use ILIKE for case-insensitive matching
- Limit results to 100 rows max
- For duplicates, group by LOWER(name) or LOWER(decision_maker_email)
- Always include the id column in results for potential actions

Example queries you should handle:
- "Find duplicate companies" → Group by LOWER(name) HAVING COUNT(*) > 1
- "Show leads without emails" → WHERE decision_maker_email IS NULL
- "How many leads per category?" → GROUP BY category with COUNT(*)
- "Find leads in beauty category from Europe" → WHERE category = 'Beauty & Cosmetics' AND region = 'Europe'
- "Show me the latest 50 leads" → ORDER BY created_at DESC LIMIT 50
- "Find invalid email formats" → WHERE decision_maker_email NOT LIKE '%@%.%'
- "Find companies with special characters" → query_type: "special_characters" - finds names with ?, !, @, #, etc.
- "Find weird company names" → query_type: "special_characters"

Respond ONLY with valid JSON, no markdown or extra text.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Verify admin access
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.log("No authorization header provided");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    console.log("Checking user auth for leadpool-ai");
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
    
    if (authError) {
      console.error("Auth error:", authError.message);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    
    if (!user) {
      console.log("No user found from token");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    
    console.log("User authenticated:", user.id);

    // Check admin or super_admin role
    const { data: isAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: user.id,
      _role: "admin",
    });

    const { data: isSuperAdmin } = await supabaseClient.rpc("has_role", {
      _user_id: user.id,
      _role: "super_admin",
    });

    if (!isAdmin && !isSuperAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { message, context } = await req.json();

    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Processing AI query:", message);

    // Get database stats for context
    const { count: totalLeads } = await supabaseClient
      .from("lead_pool")
      .select("*", { count: "exact", head: true });

    const contextInfo = `Current database has ${totalLeads || 0} leads total.`;

    // Call Lovable AI to understand the query
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `${contextInfo}\n\nUser query: ${message}` },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const aiContent = aiData.choices?.[0]?.message?.content;

    if (!aiContent) {
      throw new Error("No response from AI");
    }

    console.log("AI response:", aiContent);

    // Parse the AI response
    let parsedResponse;
    try {
      // Clean up any markdown formatting
      const cleanContent = aiContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      parsedResponse = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      return new Response(JSON.stringify({
        type: "text",
        message: aiContent,
        results: null,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Execute the SQL query
    let results = null;
    let error = null;

    if (parsedResponse.sql) {
      console.log("Executing SQL:", parsedResponse.sql);
      
      // Safety check - only allow SELECT
      if (!parsedResponse.sql.trim().toUpperCase().startsWith("SELECT")) {
        return new Response(JSON.stringify({
          type: "error",
          message: "Only SELECT queries are allowed for safety.",
          results: null,
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      try {
        const { data, error: queryError } = await supabaseClient.rpc(
          "exec_sql",
          { query: parsedResponse.sql }
        ).maybeSingle();

        if (queryError) {
          // If RPC doesn't exist, try direct query approach
          // Parse and execute based on query type
          const queryResult = await executeQuery(supabaseClient, parsedResponse);
          results = queryResult.data;
          error = queryResult.error;
        } else {
          results = data;
        }
      } catch (queryErr) {
        console.log("Using fallback query execution");
        const queryResult = await executeQuery(supabaseClient, parsedResponse);
        results = queryResult.data;
        error = queryResult.error;
      }
    }

    return new Response(JSON.stringify({
      type: parsedResponse.query_type || "general",
      message: parsedResponse.explanation || "Query executed successfully.",
      sql: parsedResponse.sql,
      results,
      action_suggestion: parsedResponse.action_suggestion,
      error: error?.message,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in leadpool-ai:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// Helper function to execute queries using Supabase client methods
async function executeQuery(supabase: any, parsedResponse: any) {
  const { query_type, sql } = parsedResponse;
  
  try {
    // For duplicate detection
    if (query_type === "duplicates" && sql.toLowerCase().includes("group by")) {
      // Handle duplicate queries specially
      const { data, error } = await supabase
        .from("lead_pool")
        .select("id, name, website, category, decision_maker_email, region, created_at");
      
      if (error) return { data: null, error };
      
      // Process duplicates in memory
      const nameGroups: Record<string, any[]> = {};
      data.forEach((lead: any) => {
        const key = lead.name?.toLowerCase().trim() || "";
        if (!nameGroups[key]) nameGroups[key] = [];
        nameGroups[key].push(lead);
      });
      
      const duplicates = Object.entries(nameGroups)
        .filter(([_, leads]) => leads.length > 1)
        .map(([name, leads]) => ({
          name: leads[0].name,
          count: leads.length,
          ids: leads.map((l: any) => l.id),
          leads: leads.slice(0, 5), // Limit to 5 examples
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 50);
      
      return { data: duplicates, error: null };
    }
    
    // For analytics/count queries
    if (query_type === "analytics" && sql.toLowerCase().includes("group by category")) {
      const { data, error } = await supabase
        .from("lead_pool")
        .select("category");
      
      if (error) return { data: null, error };
      
      const counts: Record<string, number> = {};
      data.forEach((lead: any) => {
        counts[lead.category] = (counts[lead.category] || 0) + 1;
      });
      
      const results = Object.entries(counts)
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count);
      
      return { data: results, error: null };
    }

    // For region analytics
    if (query_type === "analytics" && sql.toLowerCase().includes("group by region")) {
      const { data, error } = await supabase
        .from("lead_pool")
        .select("region");
      
      if (error) return { data: null, error };
      
      const counts: Record<string, number> = {};
      data.forEach((lead: any) => {
        const region = lead.region || "Unknown";
        counts[region] = (counts[region] || 0) + 1;
      });
      
      const results = Object.entries(counts)
        .map(([region, count]) => ({ region, count }))
        .sort((a, b) => b.count - a.count);
      
      return { data: results, error: null };
    }
    
    // For missing data queries
    if (query_type === "missing_data") {
      let query = supabase.from("lead_pool").select("id, name, website, category, decision_maker_name, decision_maker_email, region");
      
      if (sql.toLowerCase().includes("email is null")) {
        query = query.is("decision_maker_email", null);
      } else if (sql.toLowerCase().includes("website is null")) {
        query = query.is("website", null);
      } else if (sql.toLowerCase().includes("decision_maker_name is null")) {
        query = query.is("decision_maker_name", null);
      }
      
      const { data, error } = await query.limit(100);
      return { data, error };
    }

    // For data quality (invalid emails)
    if (query_type === "data_quality" && sql.toLowerCase().includes("email")) {
      const { data, error } = await supabase
        .from("lead_pool")
        .select("id, name, decision_maker_email")
        .not("decision_maker_email", "is", null);
      
      if (error) return { data: null, error };
      
      // Filter invalid emails
      const invalidEmails = data.filter((lead: any) => {
        const email = lead.decision_maker_email;
        return !email.includes("@") || !email.includes(".");
      }).slice(0, 100);
      
      return { data: invalidEmails, error: null };
    }

    // For special characters in names
    if (query_type === "special_characters") {
      const { data, error } = await supabase
        .from("lead_pool")
        .select("id, name, website, category, decision_maker_email, region");
      
      if (error) return { data: null, error };
      
      // Filter names with special characters
      const specialCharRegex = /[?!@#$%^&*()+=\[\]{};':"\\|<>\/~`]/;
      const weirdNames = data.filter((lead: any) => {
        const name = lead.name || "";
        return specialCharRegex.test(name);
      }).slice(0, 100);
      
      return { data: weirdNames, error: null };
    }
    
    // For search queries
    if (query_type === "search") {
      let query = supabase.from("lead_pool").select("id, name, website, category, decision_maker_name, decision_maker_email, region, created_at");
      
      // Try to extract filters from SQL
      const categoryMatch = sql.match(/category\s*=\s*'([^']+)'/i);
      const regionMatch = sql.match(/region\s*=\s*'([^']+)'/i);
      const nameMatch = sql.match(/name\s+ilike\s+'%([^%]+)%'/i);
      
      if (categoryMatch) {
        query = query.eq("category", categoryMatch[1]);
      }
      if (regionMatch) {
        query = query.eq("region", regionMatch[1]);
      }
      if (nameMatch) {
        query = query.ilike("name", `%${nameMatch[1]}%`);
      }
      
      const { data, error } = await query.order("created_at", { ascending: false }).limit(100);
      return { data, error };
    }
    
    // Default: return latest leads
    const { data, error } = await supabase
      .from("lead_pool")
      .select("id, name, website, category, decision_maker_name, decision_maker_email, region, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    
    return { data, error };
    
  } catch (err) {
    console.error("Query execution error:", err);
    return { data: null, error: err };
  }
}
