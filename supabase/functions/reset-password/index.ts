import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "https://esm.sh/zod@3.23.8";
import { resolveEmailFrom, emailFromErrorResponse } from '../_shared/email.ts';

// Product name used in email copy — set via `supabase secrets set APP_NAME="Your Program"`
const APP_NAME = Deno.env.get("APP_NAME") ?? "Causeway";
// Sender: EMAIL_FROM (required, validated) — see _shared/email.ts

// Product name used in email copy — set via `supabase secrets set APP_NAME="Your Program"`

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ResetRequestSchema = z.object({
  email: z.string().email('Invalid email format').max(255),
  type: z.enum(['request', 'verify']).default('request'),
  token: z.string().max(1000).optional(),
  newPassword: z.string().min(8).max(128).optional(),
}).refine(
  (data) => data.type !== 'verify' || (data.token && data.newPassword),
  { message: 'Token and newPassword required for verify type' }
);

// Password reset email template (Arabic RTL)
const getPasswordResetEmailTemplate = (name: string, resetLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>إعادة تعيين كلمة المرور - برنامج ${APP_NAME}</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f4f7; direction: rtl;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #006C35 0%, #00913E 100%); padding: 40px 40px 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: bold;">${APP_NAME}</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0; font-size: 16px;">مساحة لإدارة البرامج</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">إعادة تعيين كلمة المرور</h2>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                ${name ? `عزيزي ${name}،` : 'مرحباً،'}
              </p>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في برنامج <strong style="color: #006C35;">"${APP_NAME}"</strong>.
              </p>

              <div style="background-color: #FEF3C7; border-right: 4px solid #F59E0B; padding: 15px 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #92400E; font-size: 14px; margin: 0;">
                  ⏱️ هذا الرابط صالح لمدة <strong>ساعة واحدة فقط</strong>.
                </p>
              </div>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${resetLink}" style="display: inline-block; background: linear-gradient(135deg, #006C35 0%, #00913E 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(0, 108, 53, 0.3);">
                      إعادة تعيين كلمة المرور
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color: #888888; font-size: 14px; line-height: 1.6; margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #eee;">
                إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذه الرسالة.
                <br><br>
                إذا لم تتمكن من النقر على الزر، انسخ الرابط التالي والصقه في متصفحك:
                <br>
                <a href="${resetLink}" style="color: #006C35; word-break: break-all;">${resetLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 30px 40px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: #888888; font-size: 14px; margin: 0;">
                هذه الرسالة مرسلة من برنامج ${APP_NAME}
              </p>
              <p style="color: #aaaaaa; font-size: 12px; margin: 10px 0 0;">
                © 2024 جميع الحقوق محفوظة
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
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
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY is not configured');
    }

    const resend = new Resend(resendApiKey);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAdmin = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const rawBody = await req.json();
    const parsed = ResetRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'Invalid input' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { email, type, token, newPassword } = parsed.data;

    // Handle password update with token
    if (type === 'verify' && token && newPassword) {
      console.log('Verifying token and updating password');

      const { data, error } = await supabaseAdmin.auth.verifyOtp({
        token_hash: token,
        type: 'recovery',
      });

      if (error) {
        console.error('Token verification error:', error);
        return new Response(JSON.stringify({ error: 'رابط غير صالح أو منتهي الصلاحية' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (!data.user) {
        return new Response(JSON.stringify({ error: 'لم يتم العثور على المستخدم' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        data.user.id,
        { password: newPassword }
      );

      if (updateError) {
        console.error('Password update error:', updateError);
        return new Response(JSON.stringify({ error: 'فشل تحديث كلمة المرور' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      console.log('Password updated successfully for user:', data.user.id);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Handle password reset request
    console.log(`Processing password reset request`);

    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: email,
    });

    if (linkError) {
      console.error('Error generating reset link:', linkError);
      // Don't reveal if email exists or not
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let userName = '';
    const { data: member } = await supabaseAdmin
      .from('members')
      .select('name_ar')
      .eq('email', email)
      .single();

    if (member) {
      userName = member.name_ar;
    } else {
      const { data: task_lead } = await supabaseAdmin
        .from('task_lead_invitations')
        .select('name')
        .eq('email', email)
        .single();

      if (task_lead) {
        userName = task_lead.name || '';
      }
    }

    const hashedToken = linkData.properties?.hashed_token;

    if (!hashedToken) {
      console.error('No hashed_token in response');
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const siteUrl = (Deno.env.get("SITE_URL") ?? "http://localhost:5173").replace(/\/+$/, "");
    const resetLink = `${siteUrl}/reset-password?token=${hashedToken}`;

    console.log(`Sending password reset email`);

    const { data: emailData, error: emailError } = await resend.emails.send({
      from: emailFrom.from,
      to: [email],
      subject: 'إعادة تعيين كلمة المرور - برنامج ${APP_NAME}',
      html: getPasswordResetEmailTemplate(userName, resetLink),
    });

    if (emailError) {
      console.error('Error sending email:', emailError);
      throw new Error(`Failed to send email: ${emailError.message}`);
    }

    console.log(`Password reset email sent successfully: ${emailData?.id}`);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in reset-password function:', error);
    // Always return success to prevent email enumeration
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
};

serve(handler);
