import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from 'https://esm.sh/zod@3.23.8';
import {
  chat,
  DEFAULT_SYSTEM_PROMPT,
  loadLlmConfig,
  LlmNotConfigured,
  LlmUpstreamError,
} from './llm.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const RequestSchema = z.object({
  member_id: z.string().uuid('Invalid member_id format'),
  attachment_text: z.string().max(50000).optional(),
  extra_notes: z.string().max(5000).optional(),
  learning_goal: z.string().max(500).optional(),
});

const PRIVILEGED_ROLES = new Set(['admin', 'coordinator']);

/** Log only non-sensitive metadata; redact emails/JWTs and cap length. Never log request bodies or prompts. */
function safeLogError(scope: string, error: unknown) {
  const name = error instanceof Error ? error.name : typeof error;
  const raw = error instanceof Error ? error.message : '';
  const msg = raw
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>')
    .replace(/eyJ[A-Za-z0-9_-]{10,}/g, '<jwt>')
    .slice(0, 200);
  console.error(`${scope}:`, name, msg);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ---- caller verification (verify_jwt=false in config.toml, so it is done here) ----
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized', code: 'unauthorized' }, 401);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAdmin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: caller }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !caller) {
      return json({ error: 'Unauthorized', code: 'unauthorized' }, 401);
    }

    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return json({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }, 400);
    }
    const { member_id, attachment_text, extra_notes, learning_goal } = parsed.data;

    const { data: member, error: memberError } = await supabaseAdmin
      .from('members')
      .select('*')
      .eq('id', member_id)
      .single();

    if (memberError || !member) {
      return json({ error: 'Member not found' }, 404);
    }

    // ---- authorization: the member themself, or an admin / account task_lead ----
    const { data: roles } = await supabaseAdmin.from('user_roles').select('role').eq('user_id', caller.id);
    const privileged = (roles ?? []).some((r: { role: string }) => PRIVILEGED_ROLES.has(r.role));
    const isSelf = member.user_id === caller.id;
    if (!privileged && !isSelf) {
      return json({ error: 'Forbidden', code: 'forbidden' }, 403);
    }

    // ---- prompt (built here, never logged) ----
    let userPrompt = 'قم بإنشاء خطة تعلّم وتنفيذ شخصية للعضو داخل برنامج ما بناءً على المعلومات التالية:\n\n';

    if (attachment_text) {
      userPrompt += `**المرفقات المرفقة:**\n${attachment_text}\n\n`;
    } else if (member.attachment_url) {
      userPrompt += `**ملاحظة:** العضو لديه مرفق مسجلة في النظام\n\n`;
    }

    userPrompt += `**البيانات المسجلة في النظام:**
- الاسم: ${member.name_ar || member.name_en || 'غير محدد'}
- مجال الاهتمام: ${member.category || 'غير محدد'}
- المستوى: ${member.experience_level || 'غير محدد'}
- المجموعة: ${member.entity || 'غير محدد'}
- المهارات: ${(member.skills || []).join('، ') || 'غير محدد'}
`;

    if (member.bio) {
      userPrompt += `- نبذة: ${member.bio}\n`;
    }

    userPrompt += '\n';

    if (extra_notes && extra_notes.trim()) {
      userPrompt += `**ملاحظات إضافية من العضو:**\n${extra_notes.trim()}\n\n`;
    }

    if (learning_goal) {
      userPrompt += `**هدف التعلّم:** ${learning_goal}\n\n`;
    }

    // ---- model call ----
    const cfg = loadLlmConfig(Deno.env);
    const systemPrompt = Deno.env.get('LLM_SYSTEM_PROMPT')?.trim() || DEFAULT_SYSTEM_PROMPT;
    const planContent = await chat(cfg, systemPrompt, userPrompt);

    if (!planContent) {
      return json({ error: 'لم يتم إنشاء محتوى الخطة', code: 'empty_plan' }, 502);
    }

    // ---- persist ----
    const { data: existingPlans } = await supabaseAdmin
      .from('development_plans')
      .select('version')
      .eq('member_id', member_id)
      .order('version', { ascending: false })
      .limit(1);

    const newVersion = (existingPlans?.[0]?.version || 0) + 1;

    const { data: savedPlan, error: saveError } = await supabaseAdmin
      .from('development_plans')
      .insert({
        member_id,
        learning_goal: learning_goal || null,
        plan_content: planContent,
        version: newVersion,
      })
      .select()
      .single();

    if (saveError) {
      safeLogError('generate-development-plan: save failed', saveError);
      return json({ error: 'فشل في حفظ الخطة', code: 'save_failed' }, 500);
    }

    await supabaseAdmin.from('activity_events').insert({
      member_id,
      user_id: member.user_id,
      event_type: 'development_plan_generate',
      event_data: { version: newVersion, has_cv: !!attachment_text, has_notes: !!extra_notes, has_learning_goal: !!learning_goal }
    });

    console.log('Plan generated:', { version: newVersion, provider: cfg.provider });

    return json({ success: true, plan: savedPlan, message: 'تم إنشاء خطتي بنجاح' });

  } catch (error) {
    if (error instanceof LlmNotConfigured) {
      // Operator-facing; names missing variables only — never values.
      return json({ error: error.message, code: 'ai_not_configured', doc: 'docs/CONFIGURATION.md#bring-your-own-ai' }, 503);
    }
    if (error instanceof LlmUpstreamError) {
      // Never echo the upstream body: it can mirror prompt content (Attachment text, names).
      console.error('generate-development-plan: upstream error', { provider: error.provider, status: error.status });
      return json({
        error: 'تعذر الاتصال بمزود الذكاء الاصطناعي. يرجى المحاولة لاحقاً.',
        code: 'ai_upstream_error',
        provider: error.provider,
        status: error.status,
      }, 502);
    }
    safeLogError('generate-development-plan: unexpected error', error);
    return json({ error: 'حدث خطأ غير متوقع', code: 'internal_error' }, 500);
  }
});
