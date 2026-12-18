import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const DeleteSchema = z.object({
  member_ids: z.array(z.string().uuid()).min(1, 'At least one member ID required').max(100, 'Maximum 100 members per request'),
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    // Check admin role
    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleData } = await adminClient.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
    if (!roleData) return new Response(JSON.stringify({ error: "Forbidden - admin only" }), { status: 403, headers: corsHeaders });

    // Validate input
    const rawBody = await req.json();
    const parsed = DeleteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { member_ids } = parsed.data;

    // Get user_ids for auth deletion
    const { data: members } = await adminClient
      .from("members")
      .select("id, user_id")
      .in("id", member_ids);

    const userIds = (members || []).map(p => p.user_id).filter(Boolean) as string[];

    // Delete from all related tables in order
    const tables = [
      "admin_notes",
      "invitations",
      "terms_acceptance",
      "track_preferences",
      "point_transactions",
      "activity_events",
      "cost_ledger",
      "tasks",
      "certificates",
      "development_plans",
      "checkin_logs",
      "sessions",
    ];

    const results: Record<string, number> = {};
    for (const table of tables) {
      const { data, error } = await adminClient
        .from(table)
        .delete()
        .in("member_id", member_ids)
        .select("id");

      results[table] = data?.length || 0;
      if (error) console.error(`Error deleting from ${table}:`, error.message);
    }

    // Delete user_roles for these users
    if (userIds.length > 0) {
      await adminClient.from("user_roles").delete().in("user_id", userIds);
    }

    // Delete the members themselves
    const { data: deleted, error: delError } = await adminClient
      .from("members")
      .delete()
      .in("id", member_ids)
      .select("id");

    if (delError) {
      return new Response(JSON.stringify({ error: delError.message }), { status: 500, headers: corsHeaders });
    }

    // Delete auth users
    let authDeleted = 0;
    for (const uid of userIds) {
      const { error } = await adminClient.auth.admin.deleteUser(uid);
      if (!error) authDeleted++;
      else console.error(`Failed to delete auth user ${uid}:`, error.message);
    }

    return new Response(JSON.stringify({
      success: true,
      members_deleted: deleted?.length || 0,
      auth_users_deleted: authDeleted,
      related_records: results,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
  }
});
