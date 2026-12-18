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

    // Use service role to fetch data
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Get member's primary_coordinator
    const { data: member, error: memberError } = await adminClient
      .from("members")
      .select("id, primary_coordinator")
      .eq("user_id", userId)
      .single();

    if (memberError || !member) {
      return new Response(JSON.stringify({ task_lead: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!member.primary_coordinator) {
      return new Response(JSON.stringify({ task_lead: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const coordinatorId = member.primary_coordinator;

    // Get account admin's auth info
    const { data: authUser, error: authError } = await adminClient.auth.admin.getUserById(coordinatorId);

    if (authError || !authUser?.user) {
      console.error("Could not fetch account admin auth info:", authError);
      return new Response(JSON.stringify({ task_lead: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = authUser.user.email;

    // Try to get name from task_lead_invitations
    let name = null;
    if (email) {
      const { data: taskLeadInvite } = await adminClient
        .from("task_lead_invitations")
        .select("name")
        .eq("email", email)
        .eq("status", "joined")
        .single();

      if (taskLeadInvite?.name) {
        name = taskLeadInvite.name;
      }
    }

    // If no name from invitations, try members table (rare case)
    if (!name) {
      const { data: adminMember } = await adminClient
        .from("members")
        .select("name_ar, name_en")
        .eq("user_id", coordinatorId)
        .single();

      if (adminMember) {
        name = adminMember.name_ar || adminMember.name_en;
      }
    }

    const result = {
      task_lead: {
        name: name || email?.split('@')[0] || 'منسّق المجموعة',
        email: email
      }
    };


    return new Response(JSON.stringify(result), {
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
