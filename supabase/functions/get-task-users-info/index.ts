import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const RequestSchema = z.object({
  user_ids: z.array(z.string().uuid()).max(50).optional(),
  member_ids: z.array(z.string().uuid()).max(50).optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_INTERNAL_URL") || Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller is authenticated
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate input
    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { user_ids, member_ids } = parsed.data;

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const usersResult: Record<string, { email: string; name_ar?: string; name_en?: string }> = {};
    const membersResult: Record<string, { email: string; name_ar?: string; name_en?: string }> = {};

    // Handle user_ids
    if (user_ids && user_ids.length > 0) {
      for (const userId of user_ids) {
        try {
          const { data: authUser } = await adminClient.auth.admin.getUserById(userId);
          if (authUser?.user) {
            usersResult[userId] = {
              email: authUser.user.email || '',
              name_ar: undefined,
              name_en: undefined,
            };
          }
        } catch (e) {
          console.error(`Error fetching auth user ${userId}:`, e);
        }
      }

      const { data: members } = await adminClient
        .from("members")
        .select("user_id, name_ar, name_en")
        .in("user_id", user_ids);

      members?.forEach((p) => {
        if (p.user_id && usersResult[p.user_id]) {
          usersResult[p.user_id].name_ar = p.name_ar;
          usersResult[p.user_id].name_en = p.name_en;
        }
      });

      const { data: invitations } = await adminClient
        .from("task_lead_invitations")
        .select("email, name")
        .eq("status", "joined");

      if (invitations) {
        for (const userId of user_ids) {
          if (usersResult[userId] && !usersResult[userId].name_ar && !usersResult[userId].name_en) {
            const invitation = invitations.find(inv => inv.email === usersResult[userId].email);
            if (invitation?.name) {
              usersResult[userId].name_ar = invitation.name;
              usersResult[userId].name_en = invitation.name;
            }
          }
        }
      }
    }

    // Handle member_ids
    if (member_ids && member_ids.length > 0) {
      const { data: members, error: partError } = await adminClient
        .from("members")
        .select("id, name_ar, name_en, email")
        .in("id", member_ids);

      if (partError) {
        console.error("Error fetching members:", partError);
      }

      members?.forEach((p) => {
        membersResult[p.id] = {
          email: p.email,
          name_ar: p.name_ar,
          name_en: p.name_en,
        };
      });
    }

    return new Response(JSON.stringify({
      users: usersResult,
      members: membersResult
    }), {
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
