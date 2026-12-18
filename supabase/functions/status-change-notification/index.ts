import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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

const StatusChangeSchema = z.object({
  member_name_ar: z.string().min(1).max(255),
  member_name_en: z.string().max(255).optional(),
  member_email: z.string().email().max(255),
  member_code: z.string().min(1).max(50),
  entity: z.string().max(255).optional(),
  old_status: z.string().min(1).max(50),
  new_status: z.string().min(1).max(50),
  completion_track: z.string().max(500).optional(),
  comments: z.string().max(2000).optional(),
  changed_by_email: z.string().email().max(255),
});

const STATUS_AR: Record<string, string> = {
  invited: "مدعو",
  joined: "انضم",
  terms_accepted: "وقّع شروط العضوة",
  profile_complete: "مكتمل الملف",
  active: "نشط",
  completed: "أكمل البرنامج",
  exempt: "معفى",
  removed: "محذوف",
  withdrawn: "منسحب",
};

function buildEmailHtml(data: z.infer<typeof StatusChangeSchema>, timestamp: string): string {
  const oldStatusAr = STATUS_AR[data.old_status] || data.old_status;
  const newStatusAr = STATUS_AR[data.new_status] || data.new_status;

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:'Segoe UI',Tahoma,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
  <tr><td style="background:#0066B3;padding:24px 32px;">
    <h1 style="margin:0;color:#fff;font-size:20px;">🔔 إشعار تغيير حالة عضو</h1>
  </td></tr>
  <tr><td style="padding:32px;">
    <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="color:#6b7280;width:140px;border-bottom:1px solid #e5e7eb;">الاسم (عربي)</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.member_name_ar}</td></tr>
      ${data.member_name_en ? `<tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">الاسم (إنجليزي)</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.member_name_en}</td></tr>` : ""}
      <tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">رقم العضو</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.member_code}</td></tr>
      <tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">البريد الإلكتروني</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.member_email}</td></tr>
      ${data.entity ? `<tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">الجهة</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.entity}</td></tr>` : ""}
      <tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">الحالة السابقة</td>
          <td style="border-bottom:1px solid #e5e7eb;"><span style="background:#e5e7eb;padding:4px 12px;border-radius:12px;font-size:14px;">${oldStatusAr}</span></td></tr>
      <tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">الحالة الجديدة</td>
          <td style="border-bottom:1px solid #e5e7eb;"><span style="background:${data.new_status === "withdrawn" ? "#fee2e2;color:#dc2626" : "#dcfce7;color:#16a34a"};padding:4px 12px;border-radius:12px;font-size:14px;font-weight:600;">${newStatusAr}</span></td></tr>
      ${data.completion_track ? `<tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">المسار / السبب</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.completion_track}</td></tr>` : ""}
      ${data.comments ? `<tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">ملاحظات</td>
          <td style="border-bottom:1px solid #e5e7eb;">${data.comments}</td></tr>` : ""}
      <tr><td style="color:#6b7280;border-bottom:1px solid #e5e7eb;">تم التغيير بواسطة</td>
          <td style="font-weight:600;border-bottom:1px solid #e5e7eb;">${data.changed_by_email}</td></tr>
      <tr><td style="color:#6b7280;">التاريخ والوقت</td>
          <td style="font-weight:600;">${timestamp}</td></tr>
    </table>
  </td></tr>
  <tr><td style="background:#f9fafb;padding:16px 32px;text-align:center;color:#9ca3af;font-size:13px;">
    هذا الإشعار مرسل تلقائياً من نظام ${APP_NAME}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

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

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY not configured");
    }

    // Validate auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user: callerUser }, error: userError } = await supabaseAuth.auth.getUser(token);
    if (userError || !callerUser) {
      console.error("Auth error:", userError);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate input
    const rawBody = await req.json();
    const parsed = StatusChangeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const data = parsed.data;

    const timestamp = new Date().toLocaleString("ar-EG", {
      timeZone: "Asia/Riyadh",
      calendar: "gregory",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    // Fetch recipient emails from app_settings
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: setting } = await supabaseAdmin
      .from("app_settings")
      .select("setting_value")
      .eq("setting_key", "status_change_notify_emails")
      .single();

    const recipientEmails = setting?.setting_value
      ?.split(",")
      .map((e: string) => e.trim())
      .filter(Boolean) || [];

    if (recipientEmails.length === 0) {
      return new Response(JSON.stringify({ message: "No recipients configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const statusAr = STATUS_AR[data.new_status] || data.new_status;
    const subject = `تغيير حالة عضو: ${data.member_name_ar} → ${statusAr}`;
    const html = buildEmailHtml(data, timestamp);

    const results: { email: string; status: string; error?: string }[] = [];

    for (let i = 0; i < recipientEmails.length; i++) {
      const email = recipientEmails[i];
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: emailFrom.from,
            to: [email],
            subject,
            html,
          }),
        });

        const resData = await res.json();
        const status = res.ok ? "sent" : "failed";
        results.push({ email, status, error: res.ok ? undefined : JSON.stringify(resData) });

        await supabaseAdmin.from("notification_log").insert({
          event: "status_change",
          task_title: `${data.member_name_ar} → ${statusAr}`,
          recipient_email: email,
          recipient_name: null,
          status,
          error_message: res.ok ? null : JSON.stringify(resData),
        });
      } catch (err) {
        results.push({ email, status: "failed", error: String(err) });
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Status change notification error:", error);
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
