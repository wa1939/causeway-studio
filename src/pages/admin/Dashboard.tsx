import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PageHead } from '@/components/studio/Shell';
import { useAuth } from '@/contexts/AuthContext';
import { useProgramStats, useCategoryDistribution, useTrackDistribution, useTaskStats, useMemberEngagement } from '@/hooks/useProgramAnalytics';
import { TRACK_LABELS, STATUS_LABELS } from '@/types/auth';
import { categoryLabel, taskStatusLabel } from '@/lib/studioLabels';

const nf = new Intl.NumberFormat('ar-SA');
const pct = (n?: number | null) => `${Math.round((n ?? 0) * 100)}٪`;
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const lastSeen = (d: string | null) => { if (!d) return 'لم يدخل'; const days = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000); return days === 0 ? 'اليوم' : `قبل ${nf.format(days)} يوم`; };

export default function AdminDashboard() {
  const { user, isAdmin, isCoordinator } = useAuth();
  const { data: stats } = useProgramStats();
  const { data: categories = [] } = useCategoryDistribution();
  const { data: tracks = [] } = useTrackDistribution();
  const { data: taskStats } = useTaskStats();
  const { data: engagement = [] } = useMemberEngagement();

  const { data: submitted = [] } = useQuery({
    queryKey: ['dashboard-submitted', user?.id, isAdmin, isCoordinator, engagement.length],
    queryFn: async () => {
      let q = supabase.from('tasks').select('id, title, status, member_id, submitted_at, estimated_hours, assigned_by').eq('status', 'submitted').order('submitted_at', { ascending: true }).limit(8);
      if (isCoordinator && !isAdmin) { const ids = engagement.map((m) => m.id); q = q.in('member_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']); }
      const { data } = await q;
      const ids = [...new Set((data ?? []).map((t) => t.member_id).filter(Boolean) as string[])];
      const { data: members } = ids.length ? await supabase.from('members').select('id, name_ar, member_code').in('id', ids) : { data: [] };
      const leadIds = [...new Set((data ?? []).map((t) => t.assigned_by).filter(Boolean) as string[])];
      const { data: leads } = leadIds.length ? await supabase.from('tasks').select('assigned_by').in('assigned_by', leadIds).limit(1) : { data: [] };
      return (data ?? []).map((t) => ({ ...t, member: (members ?? []).find((m) => m.id === t.member_id) }));
    },
    enabled: !!user && !!engagement,
  });

  const needsHand = engagement.filter((m) => ['terms_accepted', 'profile_complete', 'active'].includes(m.status) && (!m.last_login_at || m.last_login_at < daysAgo(7))).slice(0, 6);
  const maxCat = Math.max(1, ...categories.map((c) => c.count));

  return (
    <AdminLayout>
      <PageHead kicker={isCoordinator && !isAdmin ? 'مكتب المجموعة' : 'إدارة الاستوديو'} title="إدارة الاستوديو" lede="راجع التسليمات، وتابع توزيع المهام، واعرف من يحتاج إلى مساعدة." aside={<><Link to="/admin/tasks" className="btn-grape">سجلّ المهام</Link><Link to="/admin/members" className="btn-line">سجلّ الأعضاء</Link></>} />

      <dl className="grid grid-cols-2 gap-6 border-b border-ink/70 pb-6 md:grid-cols-5">
        {[
          { l: 'أعضاء نشطون', v: stats?.active ?? 0, h: `من أصل ${nf.format(stats?.total ?? 0)}` },
          { l: 'قيد العمل', v: stats?.inProgress ?? 0, h: `${nf.format(taskStats?.hours7d ?? 0)} ساعة هذا الأسبوع` },
          { l: 'بانتظار المراجعة', v: stats?.awaitingReview ?? 0, h: 'تسليمات تنتظر مسؤول المهام' },
          { l: 'إنجازات مكتملة', v: stats?.completedMilestones ?? 0, h: `${nf.format(stats?.completed ?? 0)} عضو أكمل` },
          { l: 'تفاعل ٧ أيام', v: pct(stats?.engagement7d), h: `${nf.format(stats?.engaged7d ?? 0)} عضو نشط` },
        ].map((s) => <div key={s.l} className="border-r border-border pr-4 last:border-r-0"><dt className="tray-label">{s.l}</dt><dd className="num mt-1 text-[28px] font-bold leading-none">{s.v}</dd><dd className="mt-1.5 text-[12px] text-ink-soft">{s.h}</dd></div>)}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-10">
          <section>
            <div className="flex items-baseline justify-between border-b border-ink/70 pb-2"><h2 className="text-[18px] font-bold">طلبات المراجعة</h2><span className="text-[12px] font-normal text-ink-soft">يُحدَّث تلقائيًا · أقدم التسليمات أولًا</span><Link to="/admin/tasks" className="text-[13px] text-grape">كل المهام</Link></div>
            {submitted.length === 0 && <p className="py-6 text-[14px] text-ink-soft">لا شيء ينتظر قرارًا الآن.</p>}
            {submitted.map((t) => <Link key={t.id} to="/admin/tasks" className="register-row grid-cols-[minmax(0,1fr)_auto]"><span><span className="block text-[15px] font-semibold">{t.title}</span><span className="block text-[12px] text-ink-soft">{t.member?.name_ar || 'عضو'} · {t.member?.member_code || ''}{t.submitted_at ? ` · سلّمها ${new Date(t.submitted_at).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}` : ''}</span></span><span className="chip">مراجعة</span></Link>)}
          </section>
          <section>
            <div className="flex items-baseline justify-between border-b border-ink/70 pb-2"><h2 className="text-[18px] font-bold">يحتاجون متابعة</h2><Link to="/admin/members" className="text-[13px] text-grape">السجلّ الكامل</Link></div>
            {needsHand.length === 0 && <p className="py-6 text-[14px] text-ink-soft">الجميع حاضر هذه الأسبوع.</p>}
            {needsHand.map((m) => <Link key={m.id} to={`/admin/members/${m.id}`} className="register-row grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_160px_140px_auto]"><span><span className="block text-[15px] font-semibold">{m.name_ar || m.name_en || '—'}</span><span className="block text-[12px] text-ink-soft">{m.member_code} · {m.category ? categoryLabel(m.category) : '—'}</span></span><span className={`status status-${m.status}`}>{STATUS_LABELS[m.status as keyof typeof STATUS_LABELS]?.ar ?? m.status}</span><span className="hidden text-[13px] text-destructive md:block">{lastSeen(m.last_login_at)}</span><span className="text-[13px] text-grape">الملف</span></Link>)}
          </section>
        </div>
        <div className="space-y-8">
          <section className="sheet-flat p-5">
            <h3 className="text-[16px] font-bold">الأعضاء حسب مجال الاهتمام</h3>
            <div className="mt-3 space-y-3">{categories.map((c) => <Link key={c.slug} to={`/admin/analytics?category=${c.slug}`} className="block"><div className="flex items-center justify-between text-[14px]"><span>{c.name}</span><span className="num font-semibold">{nf.format(c.count)}</span></div><div className="mt-1 h-2 bg-muted"><div className="h-full bg-grape" style={{ width: `${(c.count / maxCat) * 100}%` }} /></div></Link>)}</div>
          </section>
          <section className="sheet-flat p-5">
            <h3 className="text-[16px] font-bold">الأعضاء حسب المسار</h3>
            <ol className="mt-2 divide-y divide-border">{tracks.map((t) => <li key={t.track} className="tray-item"><span className="text-[14px]">{TRACK_LABELS[t.track]?.ar ?? t.track}</span><span className="num text-[14px] font-semibold">{nf.format(t.count)}</span></li>)}</ol>
          </section>
          <section>
            <h3 className="border-b border-ink/70 pb-2 text-[18px] font-bold">حالة المهام</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">{(['available', 'claimed', 'in_progress', 'submitted', 'approved', 'rejected'] as const).map((s) => <Link key={s} to="/admin/tasks" className="flex items-baseline justify-between border-b border-border py-2 text-[14px]"><span className="text-ink-soft">{taskStatusLabel(s)}</span><span className="num font-semibold">{nf.format(taskStats?.[s] ?? 0)}</span></Link>)}</div>
          </section>
        </div>
      </div>
    </AdminLayout>
  );
}
