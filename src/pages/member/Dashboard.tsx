import { Link } from 'react-router-dom';
import { Mail, MessageSquare } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { PageHead } from '@/components/studio/Shell';
import { useMember } from '@/hooks/useMembers';
import { useMemberPoints, usePointTransactions, useCertificates, useCheckinLogs, useMyTasks, useAvailableTasks } from '@/hooks/useGamification';
import { pickNextAction } from '@/lib/nextAction';
import { categoryLabel, taskStatusLabel } from '@/lib/studioLabels';
import { STATUS_LABELS } from '@/types/auth';

const nf = new Intl.NumberFormat('ar-SA');
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' }) : '—');
const daysLeft = (d?: string | null) => { if (!d) return null; const ms = new Date(d).getTime() - Date.now(); return Math.ceil(ms / 86_400_000); };

export default function MemberDashboard() {
  const { memberId, isAdmin, isCoordinator } = useAuth();
  const { data: member } = useMember(memberId);
  const { data: totalPoints } = useMemberPoints(memberId);
  const { data: transactions = [] } = usePointTransactions(memberId || undefined);
  const { data: certificates = [] } = useCertificates(memberId || undefined);
  const { data: checkins = [] } = useCheckinLogs(memberId || undefined);
  const { data: myTasks = [] } = useMyTasks(memberId || undefined);
  const { data: availableTasks = [] } = useAvailableTasks();

  const { data: coordinator } = useQuery({
    queryKey: ['my-account-task_lead', memberId],
    queryFn: async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return null;
      const { data, error } = await supabase.functions.invoke('get-my-coordinator', { headers: { Authorization: `Bearer ${session.session.access_token}` } });
      if (error) return null;
      return data?.task_lead || null;
    },
    enabled: !!memberId,
  });

  const profilePercent = member?.profile_completion_percent ?? 0;
  const termsDone = !!member?.terms_acceptance;
  const tracksDone = (member?.track_preferences?.length ?? 0) > 0;
  const nextAction = pickNextAction({ myTasks: myTasks ?? [], availableTasks: availableTasks ?? [], profilePercent });

  const inflight = myTasks.filter((t) => ['claimed', 'in_progress'].includes(t.status));
  const current = inflight.find((t) => t.status === 'in_progress') ?? inflight[0] ?? null;
  const awaiting = myTasks.filter((t) => t.status === 'submitted');
  const recent = myTasks.filter((t) => ['approved', 'rejected'].includes(t.status)).slice(0, 3);
  const weekPts = transactions.filter((t) => t.created_at && Date.now() - new Date(t.created_at).getTime() < 7 * 86_400_000).reduce((s, t) => s + (t.points_awarded ?? 0), 0);
  const firstName = (member?.name_ar || member?.name_en || '').split(' ')[0] || '';

  const steps = [
    { key: 'terms', label: 'شروط العضوية', done: termsDone, href: '/member/terms', text: 'الموافقة على شروط العضوية' },
    { key: 'profile', label: 'الملف الشخصي', done: profilePercent >= 70, href: '/member/profile', text: `اكتمال ${profilePercent}٪` },
    { key: 'tracks', label: 'المسارات', done: tracksDone, href: '/member/tracks', text: 'اختر ما يناسبك' },
  ];

  return (
    <MemberLayout>
      {!memberId && (isAdmin || isCoordinator) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-r-4 border-apricot bg-apricot-soft px-4 py-3 text-[14px]">
          <span>أنت تتصفح مساحة العضو للمعاينة فقط، بدون سجل عضو — ما تراه هنا عرض للواجهة.</span>
          <Link to="/admin" className="btn-line">العودة إلى إدارة الاستوديو</Link>
        </div>
      )}
      <PageHead
        kicker={`${new Date().toLocaleDateString('ar-SA', { weekday: 'long', day: 'numeric', month: 'long' })} · مساحتي`}
        title={firstName ? `${firstName}، هذا ما أمامك اليوم.` : 'هذا ما أمامك اليوم.'}
        lede={nextAction.text}
        aside={<><Link to="/member/tasks" className="btn-grape">المهام</Link><Link to="/member/tracks" className="btn-line">المسارات</Link></>}
      />

      {/* Current assignment — featured sheet */}
      <section className="sheet p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="kicker">العمل الحالي</p>
          <span className="text-[12px] text-ink-soft">{inflight.length ? `${inflight.length} قيد العمل` : 'لا شيء قيد العمل'}</span>
        </div>
        {current ? (
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <p className="chip-grape">{categoryLabel(current.category)}</p>
              <h2 className="mt-3 text-[26px] font-bold leading-tight md:text-[32px]">{current.title}</h2>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[13px] text-ink-soft">
                <div><dt className="tray-label">الحالة</dt><dd className="mt-0.5 font-semibold text-ink">{taskStatusLabel(current.status)}</dd></div>
                <div><dt className="tray-label">الساعات</dt><dd className="num mt-0.5 font-semibold text-ink">{current.estimated_hours ?? '—'}</dd></div>
                <div><dt className="tray-label">الموعد</dt><dd className="num mt-0.5 font-semibold text-ink">{fmtDate(current.deadline)}{daysLeft(current.deadline) !== null ? ` · ${daysLeft(current.deadline)! <= 0 ? 'متأخرة' : `بعد ${daysLeft(current.deadline)} يوم`}` : ''}</dd></div>
              </dl>
            </div>
            <Link to={nextAction.href} className="btn-grape">{nextAction.label}</Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <h2 className="text-[26px] font-bold leading-tight md:text-[32px]">{awaiting.length ? 'تسليمك عند المراجعة' : 'اختر عملك التالي'}</h2>
              <p className="mt-2 text-[15px] text-ink-soft">{awaiting.length ? `${awaiting.length} تسليم بانتظار رأي مسؤول المهام. يمكنك في الأثناء حجز مهمة جديدة.` : 'لا شيء قيد العمل الآن. تصفّح المهام المتاحة أو اختر مسارًا يناسبك.'}</p>
            </div>
            <Link to={nextAction.href} className="btn-grape">{nextAction.label}</Link>
          </div>
        )}
      </section>
      <section className="mt-6 border-t border-b border-border py-4">
        <p className="kicker mb-3">أنشطتي اليومية</p>
        <div className="grid grid-cols-2 gap-x-6 md:grid-cols-4">
          {[
            { href: '/member/learning', l: 'التعلم والتطوير', d: 'موارد وأنشطة تعليمية' },
            { href: '/member/checkins', l: 'تسجيل متابعة', d: 'سجّل آخر مستجداتك' },
            { href: '/member/sessions', l: 'جلسة تدريبية', d: 'احجز وقتًا مع موجّه' },
            { href: '/member/development-plan', l: 'خطتي', d: 'خطتك ونقاطها' },
          ].map((a) => <Link key={a.href} to={a.href} className="group py-2"><span className="block text-[15px] font-semibold group-hover:text-grape">{a.l}</span><span className="block text-[12px] text-ink-soft">{a.d}</span></Link>)}
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <div className="flex items-baseline justify-between border-b border-ink/70 pb-2"><h3 className="text-[18px] font-bold">المراجعات وردود الفعل</h3><span className="text-[12px] text-ink-soft">آخر ما وصلك</span></div>
          {awaiting.length === 0 && recent.length === 0 && <p className="py-5 text-[14px] text-ink-soft">لم تصل مراجعات بعد. بعد أول تسليم ستظهر هنا ملاحظات مسؤول المهام.</p>}
          {[...awaiting, ...recent].map((t) => (
            <Link key={t.id} to="/member/tasks" className="register-row grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_140px_auto]">
              <div><p className="text-[15px] font-semibold">{t.title}</p><p className="mt-1 line-clamp-2 text-[13px] text-ink-soft">{t.status === 'rejected' ? t.rejection_reason : t.status === 'approved' ? 'اعتمدها مسؤول المهام' : 'بانتظار الرأي'}</p></div>
              <span className={`status status-${t.status} md:justify-self-center`}>{taskStatusLabel(t.status)}</span>
              <span className="text-[13px] text-grape font-semibold">فتح</span>
            </Link>
          ))}
          <div className="mt-8 flex items-baseline justify-between border-b border-ink/70 pb-2"><h3 className="text-[18px] font-bold">خطوات التأسيس</h3><span className="num text-[12px] text-ink-soft">{steps.filter((s) => s.done).length} / {steps.length}</span></div>
          <ol className="divide-y divide-border">
            {steps.map((s, i) => (
              <li key={s.key}>
                <Link to={s.href} className="register-row grid-cols-[28px_minmax(0,1fr)_auto]">
                  <span className={`num flex h-6 w-6 items-center justify-center text-[12px] font-bold ${s.done ? 'bg-ink text-canvas' : 'border border-ink/40 text-ink-soft'}`}>{s.done ? '✓' : i + 1}</span>
                  <span><span className="block text-[15px] font-semibold">{s.label}</span><span className="block text-[12px] text-ink-soft">{s.text}</span></span>
                  <span className="text-[13px] text-ink-soft">{s.done ? 'تم' : 'متابعة'}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-8">
          <div className="sheet-flat p-5">
            <div className="flex items-baseline justify-between"><h3 className="text-[16px] font-bold">حالتي الحالية</h3><span className="text-[13px] font-semibold text-grape">{member?.status ? (STATUS_LABELS[member.status as keyof typeof STATUS_LABELS]?.ar ?? member.status) : '—'}</span></div>
            <div className="mt-3 flex items-center justify-between text-[13px] text-ink-soft"><span>اكتمال الملف</span><span className="num font-semibold text-ink">{profilePercent}٪</span></div>
            <div className="mt-1.5 h-2 w-full bg-muted"><div className="h-full bg-grape" style={{ width: `${Math.min(100, profilePercent)}%` }} /></div>
            <div className="mt-4 flex items-start justify-between gap-3 border-t border-border pt-4">
              <div><p className="tray-label">الخطوة التالية</p><p className="mt-1 text-[14px] font-semibold">{nextAction.text}</p></div>
              <Link to={nextAction.href} className="btn-grape shrink-0">الانتقال الآن</Link>
            </div>
          </div>
          <div className="sheet-flat p-5">
            <h3 className="text-[16px] font-bold">آخر ٧ أيام</h3>
            <p className="num mt-3 text-[34px] font-bold leading-none">{nf.format(weekPts)}<span className="mr-1 text-[14px] font-medium text-ink-soft">نقطة</span></p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 text-[13px]">
              <div><dt className="tray-label">الرصيد</dt><dd className="num font-semibold">{nf.format(totalPoints ?? 0)}</dd></div>
              <div><dt className="tray-label">شهادات</dt><dd className="num font-semibold">{certificates.length}</dd></div>
              <div><dt className="tray-label">متابعات</dt><dd className="num font-semibold">{checkins.length}</dd></div>
            </dl>
          </div>
          <div className="sheet-flat p-5">
            <h3 className="text-[16px] font-bold">آخر الحركات</h3>
            <div className="mt-2 divide-y divide-border">
              {transactions.slice(0, 5).length === 0 && <p className="py-3 text-[13px] text-ink-soft">ستظهر النقاط هنا عند أول إنجاز.</p>}
              {transactions.slice(0, 5).map((t, i) => (
                <div key={t.id ?? i} className="tray-item"><span className="text-[14px]">{t.reason || 'نقاط'}</span><span className="num text-[14px] font-semibold text-grape">+{nf.format(t.points_awarded ?? 0)}</span></div>
              ))}
            </div>
            <Link to="/member/points" className="btn-line mt-4 w-full">سجلّ النقاط</Link>
          </div>
          <div>
            <h3 className="border-b border-ink/70 pb-2 text-[16px] font-bold">روابط سريعة</h3>
            <div className="divide-y divide-border">
              {[
                { href: '/member/profile', l: 'ملفي الشخصي' }, { href: '/member/tracks', l: 'المسارات' },
                { href: '/member/documents', l: 'المستندات' }, { href: '/member/points', l: 'سجلّ النقاط' }, { href: '/member/checkins', l: 'متابعاتي' },
              ].map((q) => <Link key={q.href} to={q.href} className="index-link"><span>{q.l}</span><span className="text-[12px] text-ink-soft">فتح</span></Link>)}
            </div>
          </div>
          {coordinator && (
            <div className="border-t-2 border-apricot pt-4">
              <p className="tray-label">منسّقك</p>
              <p className="mt-1 text-[15px] font-semibold">{coordinator.name || coordinator.email}</p>
              {coordinator.email && (
                <div className="mt-2 flex flex-wrap items-center gap-4 text-[13px]">
                  <a href={`mailto:${coordinator.email}`} className="inline-flex items-center gap-1 text-grape hover:underline"><Mail className="h-3.5 w-3.5" />إيميل<span dir="ltr" className="text-ink-soft">{coordinator.email}</span></a>
                  <a href={`https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(coordinator.email)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-grape hover:underline"><MessageSquare className="h-3.5 w-3.5" />محادثة</a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </MemberLayout>
  );
}
