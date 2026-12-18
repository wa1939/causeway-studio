import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "resend";
import { z } from "https://esm.sh/zod@3.23.8";
import { resolveEmailFrom, emailFromErrorResponse } from '../_shared/email.ts';

// Product name used in email copy — set via `supabase secrets set APP_NAME="Your Program"`
const APP_NAME = Deno.env.get("APP_NAME") ?? "Causeway";

// Sender: EMAIL_FROM (required, validated) — see _shared/email.ts

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const InviteSchema = z.object({
  type: z.enum(['member', 'task_lead']),
  ids: z.array(z.string().uuid()).max(100).optional(),
  invitationIds: z.array(z.string().uuid()).max(100).optional(),
  siteUrl: z.string().url().max(500),
}).refine(
  (data) => (data.type === 'member' && data.ids && data.ids.length > 0) ||
            (data.type === 'task_lead' && data.invitationIds && data.invitationIds.length > 0),
  { message: 'ids required for member type, invitationIds required for task_lead type' }
);

// Template for Member invitation
const getMemberEmailTemplate = (name: string, inviteLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>أهلاً بك في مساحة "${APP_NAME}"</title>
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
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">عزيزي/عزيزتي ${name} 👋</h2>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                أهلاً بك رسمياً في مساحة <strong style="color: #006C35;">"${APP_NAME}"</strong>. عضويتك هي الخطوة الأولى: أكمل ملفك، اختر مساراتك، وابدأ بمهمة تناسبك.
              </p>

              <div style="background-color: #f8f9fa; border-right: 4px solid #006C35; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #1a1a1a; font-size: 16px; font-weight: bold; margin: 0 0 15px;">ما هي خطوتك التالية؟ لضمان استفادتك الكاملة، نرجو تنفيذ الخطوات التالية:</p>
                <ol style="color: #4a4a4a; font-size: 15px; line-height: 2.2; margin: 0; padding-right: 20px;">
                  <li><strong>أكمل ملفك:</strong> أضف مهاراتك وأي مرفق يعرّف بك.</li>
                  <li><strong>حدد مساراتك:</strong> اختر المسارات التي تناسب اهتمامك (مشاريع جماعية، حلقات تعلّم، إرشاد، ورش، تحديات، مهام مفتوحة).</li>
                  <li><strong>ابدأ في "المهام":</strong> تصفّح المهام المتاحة وابدأ بما يناسبك لجمع النقاط وبناء سجل إنجاز.</li>
                </ol>
              </div>

              <div style="background-color: #E8F5E9; border-right: 4px solid #4CAF50; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #1a1a1a; font-size: 15px; line-height: 1.8; margin: 0;">
                  <strong style="color: #2E7D32;">🤝 منسّقك:</strong> تم تخصيص منسّق لمتابعة تقدمك، وستجد بياناته في الصفحة الرئيسية بعد إكمال ملفك.
                </p>
              </div>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${inviteLink}" style="display: inline-block; background: linear-gradient(135deg, #006C35 0%, #00913E 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(0, 108, 53, 0.3);">
                      الدخول إلى مساحتي
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color: #888888; font-size: 14px; line-height: 1.6; margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #eee;">
                إذا لم تتمكن من النقر على الزر، انسخ الرابط التالي والصقه في متصفحك:
                <br>
                <a href="${inviteLink}" style="color: #006C35; word-break: break-all;">${inviteLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 30px 40px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: #4a4a4a; font-size: 14px; margin: 0; font-weight: bold;">
                كل التوفيق
              </p>
              <p style="color: #888888; font-size: 14px; margin: 10px 0 0;">
                فريق برنامج ${APP_NAME}
              </p>
              <p style="color: #aaaaaa; font-size: 12px; margin: 10px 0 0;">
                © ${new Date().getFullYear()} ${APP_NAME}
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

// Template for TaskLead (Project reviewer - Task user) invitation
const getTaskLeadEmailTemplate = (name: string, role: string, inviteLink: string) => {
  // Determine template based on role
  if (role === 'admin') {
    return getAdminEmailTemplate(name, inviteLink);
  } else if (role === 'coordinator') {
    return getCoordinatorEmailTemplate(name, inviteLink);
  } else {
    // Default: Project reviewer (Task beneficiary)
    return getDepartmentTaskLeadEmailTemplate(name, inviteLink);
  }
};

// Template for Project reviewer (Task platform beneficiary)
const getDepartmentTaskLeadEmailTemplate = (name: string, inviteLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>دعوة للانضمام كمسؤول مهام في مساحة "${APP_NAME}"</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f4f7; direction: rtl;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #2563EB 0%, #3B82F6 100%); padding: 40px 40px 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: bold;">المهام</h1>
              <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0; font-size: 16px;">مساحة "${APP_NAME}" لإدارة البرامج</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">عزيزي ${name || 'مسؤول المهام'} 👋</h2>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                يسعدنا دعوتك للانضمام إلى مساحة <strong style="color: #2563EB;">"${APP_NAME}"</strong> بصفتك مسؤول مهام: تنشر المهام، تتابع التسليمات، وتراجعها.
              </p>

              <div style="background-color: #EFF6FF; border-right: 4px solid #2563EB; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #1a1a1a; font-size: 16px; font-weight: bold; margin: 0 0 15px;">ماذا يمكنك أن تفعل بهذا الحساب؟</p>
                <ul style="color: #4a4a4a; font-size: 15px; line-height: 2; margin: 0; padding-right: 20px; list-style-type: none;">
                  <li style="margin-bottom: 10px;">✅ <strong>نشر المهام:</strong> اطرح مهامًا أو مشاريع قصيرة وحدد المهارات والساعات المطلوبة.</li>
                  <li style="margin-bottom: 10px;">📋 <strong>متابعة التسليمات:</strong> تابع حالة كل مهمة وتذكّر بما ينتظر مراجعتك.</li>
                  <li>⭐ <strong>مراجعة واعتماد:</strong> راجع المخرجات واعتمدها مع تقييم وملاحظات للعضو.</li>
                </ul>
              </div>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 20px 0;">
                ابدأ بنشر أول مهمة الآن.
              </p>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${inviteLink}" style="display: inline-block; background: linear-gradient(135deg, #2563EB 0%, #3B82F6 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);">
                      الدخول إلى قائمة المراجعة
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color: #888888; font-size: 14px; line-height: 1.6; margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #eee;">
                إذا لم تتمكن من النقر على الزر، انسخ الرابط التالي والصقه في متصفحك:
                <br>
                <a href="${inviteLink}" style="color: #2563EB; word-break: break-all;">${inviteLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 30px 40px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: #888888; font-size: 14px; margin: 0;">
                فريق برنامج ${APP_NAME}
              </p>
              <p style="color: #aaaaaa; font-size: 12px; margin: 10px 0 0;">
                © ${new Date().getFullYear()} ${APP_NAME}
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

// Template for workspace admins
const getAdminEmailTemplate = (name: string, inviteLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>تفعيل حساب "مشرف المساحة" — ${APP_NAME}</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f4f7; direction: rtl;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #DC2626 0%, #EF4444 100%); padding: 40px 40px 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: bold;">${APP_NAME}</h1>
              >إعدادات المساحة<
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">مرحباً ${name || ''} 👋</h2>

              <!-- Role Badge -->
              <div style="display: inline-block; background-color: #FEE2E2; color: #DC2626; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; margin-bottom: 20px;">
                🔐 مشرف مساحة
              </div>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                تم منحك صلاحيات <strong style="color: #DC2626;">مشرف المساحة</strong> على "${APP_NAME}". بصفتك مشرفًا يمكنك إدارة الأعضاء والأدوار والاستيراد والإعدادات.
              </p>

              <div style="background-color: #FEF2F2; border-right: 4px solid #DC2626; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <ul style="color: #4a4a4a; font-size: 15px; line-height: 2; margin: 0; padding-right: 20px; list-style-type: none;">
                  <li style="margin-bottom: 10px;">📊 <strong>نظرة شاملة:</strong> الاطلاع على كل بيانات البرنامج وتقاريره.</li>
                  <li style="margin-bottom: 10px;">👥 <strong>إدارة المستخدمين:</strong> إضافة الأعضاء وتعديل الأدوار (مسؤولو مهام، منسّقون).</li>
                  <li>⚙️ <strong>إعدادات المساحة:</strong> المسارات والنقاط والإعدادات العامة.</li>
                </ul>
              </div>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 20px 0;">
                يرجى الدخول لتفعيل حسابك والاطلاع على لوحة البرنامج.
              </p>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${inviteLink}" style="display: inline-block; background: linear-gradient(135deg, #DC2626 0%, #EF4444 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3);">
                      الدخول إلى المساحة
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color: #888888; font-size: 14px; line-height: 1.6; margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #eee;">
                إذا لم تتمكن من النقر على الزر، انسخ الرابط التالي والصقه في متصفحك:
                <br>
                <a href="${inviteLink}" style="color: #DC2626; word-break: break-all;">${inviteLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 30px 40px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: #888888; font-size: 14px; margin: 0;">
                >${APP_NAME}<
              </p>
              <p style="color: #aaaaaa; font-size: 12px; margin: 10px 0 0;">
                © ${new Date().getFullYear()} ${APP_NAME}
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

// Template for Account TaskLead (Business Partner)
const getCoordinatorEmailTemplate = (name: string, inviteLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>تعيينك منسّقًا في مساحة "${APP_NAME}"</title>
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background-color: #f4f4f7; direction: rtl;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%); padding: 40px 40px 30px; border-radius: 12px 12px 0 0; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: bold;">${APP_NAME}</h1>
              >فريق البرنامج<
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">مرحباً ${name || ''} 👋</h2>

              <!-- Role Badge -->
              <div style="display: inline-block; background-color: #F3E8FF; color: #7C3AED; padding: 8px 16px; border-radius: 20px; font-size: 14px; font-weight: bold; margin-bottom: 20px;">
                🤝 منسّق
              </div>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                تم تعيينك منسّقًا في مساحة <strong style="color: #7C3AED;">"${APP_NAME}"</strong>. ستتابع مجموعة محددة من الأعضاء وتساعدهم على المضي قدمًا.
              </p>

              <div style="background-color: #F5F3FF; border-right: 4px solid #7C3AED; padding: 20px; margin: 20px 0; border-radius: 0 8px 8px 0;">
                <p style="color: #1a1a1a; font-size: 16px; font-weight: bold; margin: 0 0 15px;">دورك يشمل:</p>
                <ul style="color: #4a4a4a; font-size: 15px; line-height: 2; margin: 0; padding-right: 20px; list-style-type: none;">
                  <li style="margin-bottom: 10px;">👥 <strong>متابعة مجموعتك:</strong> قائمة بالأعضاء المسندين إليك فقط.</li>
                  <li style="margin-bottom: 10px;">📈 <strong>متابعة التقدم:</strong> نشاطهم وتفاعلهم مع المهام والجلسات.</li>
                  <li>📊 <strong>التقارير:</strong> إحصائيات مجموعتك لمساعدتهم على تجاوز التعثرات.</li>
                </ul>
              </div>

              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 20px 0; background-color: #F5F3FF; padding: 15px; border-radius: 8px; text-align: center;">
                <strong>أنت نقطة الدعم الأساسية لهؤلاء الأعضاء.</strong>
              </p>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 20px 0;">
                    <a href="${inviteLink}" style="display: inline-block; background: linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(124, 58, 237, 0.3);">
                      الدخول لمتابعة مجموعتك
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color: #888888; font-size: 14px; line-height: 1.6; margin: 30px 0 0; padding-top: 20px; border-top: 1px solid #eee;">
                إذا لم تتمكن من النقر على الزر، انسخ الرابط التالي والصقه في متصفحك:
                <br>
                <a href="${inviteLink}" style="color: #7C3AED; word-break: break-all;">${inviteLink}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8f9fa; padding: 30px 40px; border-radius: 0 0 12px 12px; text-align: center;">
              <p style="color: #888888; font-size: 14px; margin: 0;">
                فريق برنامج ${APP_NAME}
              </p>
              <p style="color: #aaaaaa; font-size: 12px; margin: 10px 0 0;">
                © ${new Date().getFullYear()} ${APP_NAME}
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
const getPasswordResetEmailTemplate = (name: string, resetLink: string) => `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>إعادة تعيين كلمة المرور</title>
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
              <h2 style="color: #1a1a1a; margin: 0 0 20px; font-size: 24px;">إعادة تعيين كلمة المرور 🔐</h2>
              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 20px;">
                مرحباً ${name}،
              </p>
              <p style="color: #4a4a4a; font-size: 16px; line-height: 1.8; margin: 0 0 30px;">
                لقد تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك. انقر على الزر أدناه لإنشاء كلمة مرور جديدة.
              </p>

              <!-- CTA Button -->
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center">
                    <a href="${resetLink}" style="display: inline-block; background: linear-gradient(135deg, #DC2626 0%, #EF4444 100%); color: #ffffff; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-size: 18px; font-weight: bold; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3);">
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
                <a href="${resetLink}" style="color: #DC2626; word-break: break-all;">${resetLink}</a>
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
                © ${new Date().getFullYear()} ${APP_NAME}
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
  // Handle CORS preflight requests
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

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('Missing or invalid Authorization header');
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create Supabase client with service role
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Verify the requesting user using getClaims
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);

    if (claimsError || !claimsData?.claims) {
      console.error('Claims verification failed:', claimsError);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = claimsData.claims.sub as string;
    console.log('Verified user:', userId);

    // Check if user is admin
    const { data: roles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin');

    if (!roles || roles.length === 0) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const rawBody = await req.json();
    const parsed = InviteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { type, ids, invitationIds, siteUrl } = parsed.data;
    console.log(`Processing ${type} invite request for ${ids?.length || invitationIds?.length} recipients`);

    const results: { success: string[]; failed: { id: string; error: string }[] } = {
      success: [],
      failed: [],
    };

    if (type === 'member' && ids) {
      // Get members with their invitations
      for (const memberId of ids) {
        try {
          // Get member data
          const { data: member, error: pError } = await supabaseAdmin
            .from('members')
            .select('id, email, name_ar')
            .eq('id', memberId)
            .single();

          if (pError || !member) {
            results.failed.push({ id: memberId, error: 'Member not found' });
            continue;
          }

          // Get or create invitation
          let { data: invitation } = await supabaseAdmin
            .from('invitations')
            .select('id, token')
            .eq('member_id', memberId)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          if (!invitation) {
            // Create new invitation
            const { data: newInv, error: invError } = await supabaseAdmin
              .from('invitations')
              .insert({
                member_id: memberId,
                status: 'pending',
                expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
              })
              .select('id, token')
              .single();

            if (invError || !newInv) {
              results.failed.push({ id: memberId, error: 'Failed to create invitation' });
              continue;
            }
            invitation = newInv;
          }

          const inviteLink = `${siteUrl}/register?token=${invitation.token}`;

          // Send email using Resend
          const { error: emailError } = await resend.emails.send({
            from: emailFrom.from,
            to: [member.email],
            subject: `مرحباً بك في مساحة "${APP_NAME}" — خطوتك الأولى`,
            html: getMemberEmailTemplate(member.name_ar, inviteLink),
          });

          if (emailError) {
            console.error(`Failed to send email to ${member.email}:`, emailError);
            results.failed.push({ id: memberId, error: emailError.message || 'Email send failed' });
            continue;
          }

          // Update invitation status
          await supabaseAdmin
            .from('invitations')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              last_resent_at: new Date().toISOString(),
              resend_count: 1,
            })
            .eq('id', invitation.id);

          results.success.push(memberId);
          console.log(`Invite sent to ${member.email}`);

        } catch (err) {
          console.error(`Error processing member ${memberId}:`, err);
          results.failed.push({ id: memberId, error: 'Unexpected error' });
        }
      }
    } else if (type === 'task_lead' && invitationIds) {
      // Process task_lead invitations
      for (const invId of invitationIds) {
        try {
          // Get task_lead invitation
          const { data: invitation, error: iError } = await supabaseAdmin
            .from('task_lead_invitations')
            .select('id, email, name, token, intended_role')
            .eq('id', invId)
            .single();

          if (iError || !invitation) {
            results.failed.push({ id: invId, error: 'Invitation not found' });
            continue;
          }

          const inviteLink = `${siteUrl}/register-task-lead?token=${invitation.token}`;

          // Determine email subject based on role
          let emailSubject = `دعوة للانضمام كمسؤول مهام في مساحة "${APP_NAME}"`;
          if (invitation.intended_role === 'admin') {
            emailSubject = 'تفعيل حساب "مشرف المساحة" — ${APP_NAME}';
          } else if (invitation.intended_role === 'coordinator') {
            emailSubject = 'تعيينك منسّقًا في مساحة ${APP_NAME}';
          }

          // Send email using Resend
          const { error: emailError } = await resend.emails.send({
            from: emailFrom.from,
            to: [invitation.email],
            subject: emailSubject,
            html: getTaskLeadEmailTemplate(invitation.name || '', invitation.intended_role || 'task_lead', inviteLink),
          });

          if (emailError) {
            console.error(`Failed to send email to ${invitation.email}:`, emailError);
            results.failed.push({ id: invId, error: emailError.message || 'Email send failed' });
            continue;
          }

          // Update invitation status
          await supabaseAdmin
            .from('task_lead_invitations')
            .update({
              status: 'sent',
            })
            .eq('id', invId);

          results.success.push(invId);
          console.log(`TaskLead invite sent to ${invitation.email}`);

        } catch (err) {
          console.error(`Error processing task_lead invitation ${invId}:`, err);
          results.failed.push({ id: invId, error: 'Unexpected error' });
        }
      }
    }

    console.log(`Invite results: ${results.success.length} success, ${results.failed.length} failed`);

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in send-invite function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
};

serve(handler);
