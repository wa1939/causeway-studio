import { useState } from 'react';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { PageHead } from '@/components/studio/Shell';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Mail } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCategories, useAvailableTasks, useMyTasks, useClaimTask, useStartTask, useSubmitTask, useWithdrawFromTask } from '@/hooks/useGamification';
import { useCostSettings } from '@/hooks/useCosts';
import { useTaskLeadsInfo, usePendingTaskLeadsInfo } from '@/hooks/useTaskUserInfo';
import { taskStatusLabel, categoryLabel } from '@/lib/studioLabels';

type TaskRow = { id: string; title: string; status: string; description?: string | null; requirements?: string | null; estimated_hours?: number | null; deadline?: string | null; start_date?: string | null; category?: string | null; support_document_url?: string | null; rejection_reason?: string | null; points_awarded?: number | null; submitted_at?: string | null; assigned_by?: string | null; pending_task_lead_email?: string | null };

const STAGES: { key: string; label: string; statuses: string[] }[] = [
  { key: 'all', label: 'الكل', statuses: [] },
  { key: 'available', label: 'متاحة', statuses: ['available'] },
  { key: 'claimed', label: 'محجوزة', statuses: ['claimed'] },
  { key: 'in_progress', label: 'قيد العمل', statuses: ['in_progress'] },
  { key: 'submitted', label: 'مُسلَّمة', statuses: ['submitted'] },
  { key: 'closed', label: 'مغلقة', statuses: ['approved', 'rejected', 'cancelled'] },
];
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' }) : 'بدون موعد');

export default function MemberTasks() {
  const { memberId } = useAuth();
  const { toast } = useToast();
  const [stage, setStage] = useState('all');
  const [family, setFamily] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'claim' | 'withdraw'; task: TaskRow } | null>(null);
  const [submitFor, setSubmitFor] = useState<TaskRow | null>(null);
  const [supportUrl, setSupportUrl] = useState('');

  const { data: categories = [] } = useCategories();
  const { data: availableTasks = [] } = useAvailableTasks(family);
  const { data: myTasks = [] } = useMyTasks(memberId || undefined);
  const { data: costSettings } = useCostSettings();
  const claimTask = useClaimTask(); const startTask = useStartTask(); const submitTask = useSubmitTask(); const withdrawTask = useWithdrawFromTask();
  const pph = Number(costSettings?.find(s => s.setting_key === 'points_per_hour')?.setting_value ?? 10);
  const points = (t: TaskRow) => t.points_awarded ?? Math.round(pph * (t.estimated_hours ?? 0));
  const busy = claimTask.isPending || startTask.isPending || submitTask.isPending || withdrawTask.isPending;

  const familyName = (slug?: string | null) => categoryLabel(slug, categories);
  const pool: TaskRow[] = Array.from(new Map([...availableTasks,...myTasks].map(t => [t.id,t])).values());
  const rows = pool.filter((t) => (stage === 'all' ? true : STAGES.find((s) => s.key === stage)!.statuses.includes(t.status)) && (family === 'all' || t.category === family ))
    .sort((a, b) => ['in_progress', 'claimed', 'submitted', 'available', 'approved', 'rejected', 'cancelled'].indexOf(a.status) - ['in_progress', 'claimed', 'submitted', 'available', 'approved', 'rejected', 'cancelled'].indexOf(b.status));
  const count = (s: typeof STAGES[number]) => (s.key === 'all' ? pool.length : s.key === 'available' ? (availableTasks as TaskRow[]).length + (myTasks as TaskRow[]).filter((t) => t.status === 'available').length : (myTasks as TaskRow[]).filter((t) => s.statuses.includes(t.status)).length);
  const leadIds = [...new Set(pool.map((t) => t.assigned_by).filter(Boolean) as string[])];
  const pendingLeadEmails = [...new Set(pool.map((t) => t.pending_task_lead_email).filter(Boolean) as string[])];
  const { data: taskLeadsInfo = {} } = useTaskLeadsInfo(leadIds);
  const { data: pendingLeadsInfo = {} } = usePendingTaskLeadsInfo(pendingLeadEmails);
  // Lead for a task: registered lead by assigned_by first, then the pending invitation by e-mail.
  const leadOf = (t: TaskRow): { name: string; email: string | null } | null => {
    const registered = t.assigned_by ? taskLeadsInfo[t.assigned_by] : null;
    const contact = registered?.email || t.pending_task_lead_email || '';
    const email = /^[^\s@]+@[^\s@]+$/.test(contact) ? contact : null;
    let name = registered?.name_ar || registered?.name_en || null;
    if (!name && email) name = pendingLeadsInfo[email.toLowerCase()]?.name || null;
    if (!name && t.pending_task_lead_email) name = pendingLeadsInfo[t.pending_task_lead_email.toLowerCase()]?.name || null;
    return email || name ? { name: name || 'مسؤول المهام', email } : null;
  };

  const run = async (fn: () => Promise<unknown>, ok: string): Promise<boolean> => { try { await fn(); toast({ title: ok }); setOpenId(null); return true; } catch (e: unknown) { toast({ variant: 'destructive', title: 'تعذّر إكمال الطلب', description: e instanceof Error ? e.message : 'حاول مرة أخرى.' }); return false; } };
  const onClaim = async () => { if (memberId && confirm && (await run(() => claimTask.mutateAsync({ taskId: confirm.task.id, memberId }), 'حجزت المهمة'))) setConfirm(null); };
  const onStart = (t: TaskRow) => run(() => startTask.mutateAsync(t.id), 'بدأت المهمة');
  const onWithdraw = async () => { if (confirm && (await run(() => withdrawTask.mutateAsync(confirm.task.id), 'أُعيدت المهمة إلى المتاحة'))) setConfirm(null); };
  const onSubmit = async () => { if (!submitFor) return; if (await run(() => submitTask.mutateAsync({ taskId: submitFor.id, supportDocumentUrl: supportUrl.trim() || undefined }), 'أُرسل عملك للمراجعة')) { setSubmitFor(null); setSupportUrl(''); } };

  const actions = (t: TaskRow) => {
    if (!memberId) return <span className="text-sm text-ink-soft">معاينة فقط</span>;
    switch (t.status) {
      case 'available': return <button className="btn-grape" onClick={() => setConfirm({ kind: 'claim', task: t })}>احجز هذه المهمة</button>;
      case 'claimed': return <div className="flex flex-wrap gap-2"><button className="btn-grape" onClick={() => onStart(t)}>ابدأ العمل</button><button className="btn-line" onClick={() => setConfirm({ kind: 'withdraw', task: t })}>تنحِّ عنها</button></div>;
      case 'in_progress': return <div className="flex flex-wrap gap-2"><button className="btn-grape" onClick={() => setSubmitFor(t)}>أرسل للمراجعة</button><button className="btn-line" onClick={() => setConfirm({ kind: 'withdraw', task: t })}>تنحِّ عنها</button></div>;
      default: return <span className="text-[13px] text-ink-soft">{t.status === 'submitted' ? 'بانتظار رأي مسؤول المهام' : t.status === 'approved' ? `اعتمدت · +${points(t)} نقطة` : t.status === 'rejected' ? 'أُعيدت بملاحظات' : 'أُلغيت'}</span>;
    }
  };

  return (
    <MemberLayout>
      <PageHead kicker="الاستوديو · المهام" title="ماذا تصنع اليوم؟" lede="المهام المتاحة لك، وما في يدك الآن. كل مهمة بساعاتها وموعدها ونقاطها." />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STAGES.map((s) => <button key={s.key} type="button" data-on={stage === s.key} onClick={() => setStage(s.key)} className="chip whitespace-nowrap">{s.label}<span className="num opacity-70">{count(s)}</span></button>)}
        <select value={family} onChange={(e) => setFamily(e.target.value)} className="field ml-auto w-auto py-1 text-[13px]">
          <option value="all">كل المجالات</option>
          {categories.map((c) => <option key={c.id} value={c.name_en.toLowerCase().replace(/\s+/g, '_')}>{c.name_ar ?? c.name_en}</option>)}
        </select>
      </div>

      <div className="mt-6 border-t border-ink/70">
        {rows.length === 0 && <p className="py-10 text-[15px] text-ink-soft">{stage === 'all' ? 'لا مهام بعد. ستظهر هنا المهام التي ينشرها مسؤولو المهام.' : 'لا شيء في هذه المرحلة.'}</p>}
        {rows.map((t, i) => (
          <article key={t.id} className="border-b border-border/80">
            <div className="register-row grid-cols-[minmax(0,1fr)] md:grid-cols-[32px_minmax(0,1fr)_170px_auto]">
              <span className="num hidden text-[12px] text-ink-soft md:block">{String(i + 1).padStart(2, '0')}</span>
              <button type="button" onClick={() => setOpenId(openId === t.id ? null : t.id)} className="text-start">
                <span className="flex flex-wrap items-center gap-2"><span className="chip-grape">{familyName(t.category)}</span><span className={`status status-${t.status}`}>{taskStatusLabel(t.status)}</span></span>
                <span className="mt-1.5 block text-[17px] font-bold leading-snug">{t.title}</span>
              </button>
              <dl className="hidden text-[12px] text-ink-soft md:grid md:grid-cols-4 md:gap-3">
                <div><dt className="tray-label">ساعات</dt><dd className="num font-semibold text-ink">{t.estimated_hours ?? '—'}</dd></div>
                <div><dt className="tray-label">البداية</dt><dd className="num font-semibold text-ink">{t.start_date ? new Date(t.start_date).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' }) : '—'}</dd></div>
                <div><dt className="tray-label">الموعد</dt><dd className="num font-semibold text-ink">{fmtDate(t.deadline)}</dd></div>
                <div><dt className="tray-label">نقاط</dt><dd className="num font-semibold text-grape">{t.status === 'approved' ? `+${t.points_awarded ?? points(t)}` : `~${points(t)}`}</dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions(t)}</div>
            </div>
            {openId === t.id && (
              <div className="mb-5 grid gap-5 border-r-2 border-grape pr-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div><p className="tray-label">الوصف</p><p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed">{t.description || 'لا وصف إضافي.'}</p></div>
                <div>
                  <p className="tray-label">المتطلبات</p><p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed">{t.requirements || 'تسليم العمل مع رابط أو مرفق إن وجد.'}</p>
                  {leadOf(t) && (
                    <div className="mt-3 border border-border bg-paper p-3">
                      <p className="tray-label mb-1.5">مسؤول المهمة</p>
                      <p className="text-[14px] font-semibold">{leadOf(t)!.name}{!t.assigned_by && t.pending_task_lead_email ? ' · دعوة لم تُقبل بعد' : ''}</p>
                      {leadOf(t)!.email && <a href={`mailto:${leadOf(t)!.email}`} onClick={(e) => e.stopPropagation()} dir="ltr" className="mt-1 inline-flex items-center gap-1 text-[12px] text-grape hover:underline"><Mail className="h-3 w-3" />{leadOf(t)!.email}</a>}
                    </div>
                  )}
                  {t.status === 'rejected' && t.rejection_reason && <p className="mt-3 border-r-2 border-destructive pr-3 text-[13px] text-destructive">ملاحظات المراجع: {t.rejection_reason}</p>}
                  {t.support_document_url && <a href={t.support_document_url} target="_blank" rel="noreferrer" dir="ltr" className="mt-3 block break-all text-[13px] text-grape underline">{t.support_document_url}</a>}
                  <p className="mt-3 text-[12px] text-ink-soft md:hidden">ساعات {t.estimated_hours ?? '—'}{t.start_date ? ` · البداية ${new Date(t.start_date).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}` : ''} · موعد {fmtDate(t.deadline)} · نقاط {t.status === 'approved' ? `+${t.points_awarded ?? points(t)}` : `~${points(t)}`}</p>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.kind === 'claim' ? 'حجز المهمة' : 'التنحي عن المهمة'}</DialogTitle>
            <DialogDescription>{confirm?.kind === 'claim' ? `ستُحجز «${confirm.task.title}» باسمك وستظهر ضمن المهام المحجوزة.` : `ستعود «${confirm?.task.title}» إلى المهام المتاحة ويمكن لعضو آخر حجزها.`}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-start">
            <button className="btn-grape" disabled={busy} onClick={confirm?.kind === 'claim' ? onClaim : onWithdraw}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{confirm?.kind === 'claim' ? 'تأكيد الحجز' : 'تأكيد التنحي'}</button>
            <button className="btn-line" onClick={() => setConfirm(null)}>إلغاء</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!submitFor} onOpenChange={(o) => !o && setSubmitFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>إرسال «{submitFor?.title}» للمراجعة</DialogTitle>
            <DialogDescription>ألصق رابط عملك (ملف مشترك، مستند، أو صفحة). سيطّلع عليه مسؤول المهام ويعتمد المهمة أو يعيدها بملاحظات.</DialogDescription>
          </DialogHeader>
          <label className="block"><span className="mb-1.5 block text-[13px] font-medium">رابط التسليم (اختياري)</span><input dir="ltr" value={supportUrl} onChange={(e) => setSupportUrl(e.target.value)} placeholder="https://" className="field" /></label>
          <DialogFooter className="gap-2 sm:justify-start">
            <button className="btn-grape" disabled={busy} onClick={onSubmit}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}إرسال</button>
            <button className="btn-line" onClick={() => setSubmitFor(null)}>إلغاء</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MemberLayout>
  );
}
