import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { resolveEmailFrom, emailFromErrorResponse } from '../_shared/email.ts';

// Product name used in email copy — set via `supabase secrets set APP_NAME="Your Program"`
const APP_NAME = Deno.env.get("APP_NAME") ?? "Causeway";

// Sender: EMAIL_FROM (required, validated) — see _shared/email.ts

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const RequestSchema = z.object({
  task_id: z.string().uuid('Invalid task_id format'),
  event: z.enum(['claimed', 'submitted', 'approved', 'rejected', 'in_progress']),
});

// Events a member may report about their own task vs. those only a reviewer may issue.
const MEMBER_EVENTS = new Set(['claimed', 'in_progress', 'submitted']);
const REVIEWER_EVENTS = new Set(['approved', 'rejected']);
const REVIEWER_ROLES = new Set(['admin', 'task_lead']);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const getEmailTemplate = (
  recipientName: string,
  taskTitle: string,
  event: string,
  extra?: { rejection_reason?: string; points_awarded?: number }
) => {
  const eventLabels: Record<string, { subject: string; body: string; color: string }> = {
    claimed: {
      subject: `تم استلام مهمة: ${taskTitle}`,
      body: `قام أحد الأعضاء باستلام المهمة <strong>"${taskTitle}"</strong>. يمكنك متابعة حالة المهمة من خلال بوابة مسؤول المهام.`,
      color: "#2563EB",
    },
    in_progress: {
      subject: `بدأ العضو العمل على مهمة: ${taskTitle}`,
      body: `بدأ أحد الأعضاء العمل على المهمة <strong>"${taskTitle}"</strong>. يمكنك متابعة تقدم المهمة من خلال بوابة مسؤول المهام.`,
      color: "#7C3AED",
    },
    submitted: {
      subject: `تم تسليم مهمة: ${taskTitle}`,
      body: `قام العضو بتسليم المهمة <strong>"${taskTitle}"</strong> وهي بانتظار مراجعتك واعتمادك.`,
      color: "#D97706",
    },
    approved: {
      subject: `تم اعتماد مهمتك: ${taskTitle}`,
      body: `تم اعتماد مهمتك <strong>"${taskTitle}"</strong> بنجاح.${extra?.points_awarded ? ` حصلت على <strong>${extra.points_awarded}</strong> نقطة.` : ""}`,
      color: "#059669",
    },
    rejected: {
      subject: `تم رفض مهمتك: ${taskTitle}`,
      body: `للأسف تم رفض مهمتك <strong>"${taskTitle}"</strong>.${extra?.rejection_reason ? `<br/><br/><strong>سبب الرفض:</strong> ${extra.rejection_reason}` : ""}`,
      color: "#DC2626",
    },
  };

  const info = eventLabels[event] || eventLabels.claimed;

  return {
    subject: info.subject,
    html: `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Tahoma,Arial,sans-serif;background:#f4f4f7;direction:rtl;">
<table role="presentation" style="width:100%;border-collapse:collapse;">
<tr><td align="center" style="padding:40px 0;">
<table role="presentation" style="width:600px;max-width:100%;border-collapse:collapse;background:#fff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,.1);">
<tr><td style="background:linear-gradient(135deg,#006C35 0%,#00913E 100%);padding:30px 40px;border-radius:12px 12px 0 0;text-align:center;">
<h1 style="color:#fff;margin:0;font-size:28px;">${APP_NAME}</h1>
<p style="color:rgba(255,255,255,.9);margin:8px 0 0;font-size:14px;">إشعار المهام</p>
</td></tr>
<tr><td style="padding:40px;">
<h2 style="color:#1a1a1a;margin:0 0 20px;font-size:20px;">مرحباً ${recipientName} 👋</h2>
<div style="background:#f8f9fa;border-right:4px solid ${info.color};padding:20px;margin:20px 0;border-radius:0 8px 8px 0;">
<p style="color:#4a4a4a;font-size:16px;line-height:1.8;margin:0;">${info.body}</p>
</div>
<p style="color:#4a4a4a;font-size:14px;line-height:1.6;margin:20px 0 0;">يمكنك الدخول إلى المنصة لمتابعة التفاصيل.</p>
</td></tr>
<tr><td style="background:#f8f9fa;padding:20px 40px;border-radius:0 0 12px 12px;text-align:center;">
<p style="color:#999;font-size:12px;margin:0;">© ${APP_NAME} - مساحة لإدارة البرامج</p>
</td></tr>
</table></td></tr></table></body></html>`,
  };
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  // Sender must be configured explicitly — there is no default on purpose. Fail before any side effect.
  const emailFrom = resolveEmailFrom(Deno.env);
  if (!emailFrom.ok) {
    return new Response(JSON.stringify(emailFromErrorResponse(emailFrom)), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // ---- caller verification (verify_jwt=false in config.toml, so it is done here) ----
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "Unauthorized", code: "unauthorized" }, 401);
  }

  try {
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey) throw new Error("RESEND_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("VITE_SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: authError } = await adminClient.auth.getUser(token);
    if (authError || !caller) {
      return json({ error: "Unauthorized", code: "unauthorized" }, 401);
    }

    // Validate input
    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, 400);
    }
    const { task_id, event } = parsed.data;

    // Fetch task with member info (user_id needed for the ownership check)
    const { data: task, error: taskErr } = await adminClient
      .from("tasks")
      .select("*, members:member_id(name_ar, name_en, email, user_id)")
      .eq("id", task_id)
      .single();

    if (taskErr || !task) {
      return json({ error: "Task not found" }, 404);
    }

    // ---- authorization: reviewer roles may send any event; a member only about their own task ----
    const { data: roles } = await adminClient.from("user_roles").select("role").eq("user_id", caller.id);
    const isReviewer = (roles ?? []).some((r: { role: string }) => REVIEWER_ROLES.has(r.role));
    const taskMember = task.members as { user_id?: string | null } | null;
    const isOwner = !!taskMember?.user_id && taskMember.user_id === caller.id;

    if (!isReviewer && !isOwner) {
      return json({ error: "Forbidden", code: "forbidden" }, 403);
    }
    if (!isReviewer && REVIEWER_EVENTS.has(event)) {
      return json({ error: "Forbidden: members cannot report review events", code: "forbidden_event" }, 403);
    }

    let recipientEmail = "";
    let recipientName = "";
    let extra: { rejection_reason?: string; points_awarded?: number } = {};

    if (event === "claimed" || event === "submitted" || event === "in_progress") {
      if (task.assigned_by) {
        const { data: userData } = await adminClient.auth.admin.getUserById(task.assigned_by);
        if (userData?.user) {
          recipientEmail = userData.user.email || "";
          const { data: mgr } = await adminClient
            .from("task_lead_invitations")
            .select("name, email")
            .eq("email", recipientEmail)
            .maybeSingle();
          recipientName = mgr?.name || userData.user.user_metadata?.name || "مسؤول المهام";
        }
      } else if (task.pending_task_lead_email) {
        const { data: mgr } = await adminClient
          .from("task_lead_invitations")
          .select("name, email")
          .eq("email", task.pending_task_lead_email)
          .maybeSingle();
        recipientEmail = task.pending_task_lead_email;
        recipientName = mgr?.name || "مسؤول المهام";
      }
    } else if (event === "approved" || event === "rejected") {
      const member = task.members as { email?: string; name_ar?: string; name_en?: string } | null;
      if (member) {
        recipientEmail = member.email || "";
        recipientName = member.name_ar || member.name_en || "العضو";
      }
      if (event === "rejected") extra.rejection_reason = task.rejection_reason;
      if (event === "approved") extra.points_awarded = task.points_awarded;
    }

    if (!recipientEmail) {
      return json({ success: false, reason: "no_recipient" });
    }

    const { subject, html } = getEmailTemplate(recipientName, task.title, event, extra);

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom.from,
        to: [recipientEmail],
        subject,
        html,
      }),
    });

    const emailSuccess = resendRes.ok;
    // Never persist or return the raw provider payload; keep the HTTP status only.
    await adminClient.from("notification_log").insert({
      task_id: task_id,
      task_title: task.title,
      event,
      recipient_email: recipientEmail,
      recipient_name: recipientName,
      status: emailSuccess ? "sent" : "failed",
      error_message: emailSuccess ? null : `resend_http_${resendRes.status}`,
    });

    return json({ success: emailSuccess });
  } catch (err) {
    console.error("task-status-notification error:", err instanceof Error ? err.name : typeof err);
    return json({ error: "Internal server error", code: "internal_error" }, 500);
  }
});
