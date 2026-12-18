import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      console.error("Missing or invalid Authorization header");
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Use anon client with the user's token to verify identity
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Verify the token and get user claims
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);

    if (claimsError || !claimsData?.claims) {
      console.error("Claims verification failed:", claimsError);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub as string;
    console.log("Verified user:", userId);

    // Use service role to check admin role (bypasses RLS)
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Check admin role
    const { data: roleData, error: roleError } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .single();

    if (roleError || !roleData) {
      console.error("Admin role check failed:", roleError?.message || "No admin role found");
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Admin verified, fetching users...");

    // Get all user_roles
    const { data: roles, error: rolesError } = await adminClient
      .from("user_roles")
      .select("user_id, role, created_at")
      .order("created_at", { ascending: false });

    if (rolesError) throw rolesError;

    // Get unique user IDs
    const userIds = [...new Set(roles?.map((r) => r.user_id) || [])];

    // Get user emails from auth.users
    const usersWithEmails: Record<string, { email: string; created_at: string }> = {};

    for (const uid of userIds) {
      const { data: authUser } = await adminClient.auth.admin.getUserById(uid);
      if (authUser?.user) {
        usersWithEmails[uid] = {
          email: authUser.user.email || uid,
          created_at: authUser.user.created_at,
        };
      }
    }

    // Get member info for names
    const { data: members } = await adminClient
      .from("members")
      .select("user_id, name_ar, name_en, email")
      .in("user_id", userIds);

    const memberMap = new Map(
      members?.map((p) => [p.user_id, p]) || []
    );

    // Get task_lead invitation info for task_leads/account task_leads
    const userEmails = Object.entries(usersWithEmails).map(([_, info]) => info.email).filter(Boolean);
    const { data: taskLeadInvitations } = await adminClient
      .from("task_lead_invitations")
      .select("email, name")
      .in("email", userEmails)
      .eq("status", "joined");

    const taskLeadInviteMap = new Map(
      taskLeadInvitations?.map((m) => [m.email, m]) || []
    );

    // Group roles by user
    const usersMap = new Map<string, { roles: string[]; created_at: string; email: string; name_ar?: string; name_en?: string }>();

    for (const role of roles || []) {
      const existing = usersMap.get(role.user_id);
      const authInfo = usersWithEmails[role.user_id];
      const memberInfo = memberMap.get(role.user_id);
      const taskLeadInfo = authInfo?.email ? taskLeadInviteMap.get(authInfo.email) : undefined;

      if (existing) {
        existing.roles.push(role.role);
      } else {
        usersMap.set(role.user_id, {
          roles: [role.role],
          created_at: role.created_at,
          email: memberInfo?.email || authInfo?.email || role.user_id,
          name_ar: memberInfo?.name_ar || taskLeadInfo?.name || undefined,
          name_en: memberInfo?.name_en || undefined,
        });
      }
    }

    const result = Array.from(usersMap.entries()).map(([user_id, data]) => ({
      user_id,
      email: data.email,
      name_ar: data.name_ar,
      name_en: data.name_en,
      roles: data.roles,
      created_at: data.created_at,
    }));

    console.log(`Returning ${result.length} users`);

    return new Response(JSON.stringify({ users: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
