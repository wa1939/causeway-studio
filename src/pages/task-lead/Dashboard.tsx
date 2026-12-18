import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TaskLeadLayout } from '@/components/layout/TaskLeadLayout';
import { PageHead } from '@/components/studio/Shell';
import { categoryLabel } from '@/lib/studioLabels';
import { useAuth } from '@/contexts/AuthContext';
import { useTasks, useCategories, useApproveTask, useRejectTask } from '@/hooks/useGamification';
import { useCostSettings } from '@/hooks/useCosts';
import { useMembersInfo } from '@/hooks/useTaskUserInfo';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const nf = new Intl.NumberFormat('ar-SA');
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' }) : 'بدون موعد');
const deadlineState = (d?: string | null) => { if (!d) return 'none'; const diff = (new Date(d).getTime() - Date.now()) / 86_400_000; return diff < 0 ? 'overdue' : diff <= 3 ? 'approaching' : 'on_track'; };
const DEADLINE_LABEL = { none: '', overdue: 'متأخرة', approaching: 'قريبة', on_track: 'في الموعد' };

export default function TaskLeadDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: allTasks = [] } = useTasks();
  const { data: categories = [] } = useCategories();
  const { data: costSettings } = useCostSettings();
  const approveTask = useApproveTask(); const rejectTask = useRejectTask();
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<'approve' | 'reject'>('approve');
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState('');

  const mine = allTasks.filter((t) => t.assigned_by === user?.id);
  const inbox = mine.filter((t) => t.status === 'submitted').sort((a, b) => new Date(a.submitted_at ?? 0).getTime() - new Date(b.submitted_at ?? 0).getTime());
  const running = mine.filter((t) => ['claimed', 'in_progress'].includes(t.status));
  const approved = mine.filter((t) => t.status === 'approved');
  const published = mine.filter((t) => t.status === 'available');
  const rated = approved.filter((t) => t.task_lead_rating);
  const avg = rated.length ? (rated.reduce((s, t) => s + (t.task_lead_rating || 0), 0) / rated.length).toFixed(1) : '—';
  const pph = Number(costSettings?.find(s => s.setting_key === 'points_per_hour')?.setting_value ?? 10);
  const { data: membersInfo = {} } = useMembersInfo(inbox.map((t) => t.member_id).filter(Boolean) as string[]);
  const memberName = (id?: string | null) => (id && (membersInfo[id]?.name_ar || membersInfo[id]?.name_en || membersInfo[id]?.email)) || 'عضو';
  const categoryName = (slug?: string | null) => categoryLabel(slug, categories);
  const busy = approveTask.isPending || rejectTask.isPending;

  const decide = async (t: (typeof allTasks)[number]) => {
    try {
      if (mode === 'approve') await approveTask.mutateAsync({ taskId: t.id, approved_by: user!.id, points_per_hour: pph, task_lead_rating: rating, rating_notes: note.trim() || undefined });
      else { if (!note.trim()) { toast({ variant: 'destructive', title: 'اكتب سبب الإعادة' }); return; } await rejectTask.mutateAsync({ taskId: t.id, rejection_reason: note.trim() }); }
      toast({ title: mode === 'approve' ? 'اعتُمدت المهمة وأُضيفت النقاط' : 'أُعيدت بملاحظاتك' });
      setOpenId(null); setNote(''); setRating(5);
    } catch (e: unknown) { toast({ variant: 'destructive', title: 'تعذّر الحفظ', description: e instanceof Error ? e.message : 'حاول مرة أخرى.' }); }
  };

  return (
    <TaskLeadLayout>
      <PageHead kicker="مكتب المراجعة · صندوق المراجعة" title={`طلبات المراجعة · ${nf.format(inbox.length)}`} lede="افتح أي تسليم، اطّلع على العمل، ثم اعتمده بتقييم أو أعده بملاحظة واضحة." aside={<Link to="/task-lead/tasks" className="btn-ink">مهامي المنشورة</Link>} />

      <div className="grid grid-cols-2 gap-6 border-b border-ink/70 pb-6 md:grid-cols-4">
        {[
          { l: 'في صندوقك', v: inbox.length, tone: 'grape' }, { l: 'قيد التنفيذ', v: running.length, tone: 'apricot' }, { l: 'متاحة للعضو', v: published.length, tone: 'ink' }, { l: 'متوسط تقييمك', v: avg, tone: 'apricot' },
        ].map((s) => <div key={s.l} className="border-r border-border pr-4 last:border-r-0"><p className="tray-label">{s.l}</p><p className="num mt-1 text-[28px] font-bold leading-none">{s.v}</p><span className={`mt-3 block h-[3px] w-8 ${s.tone === 'apricot' ? 'bg-apricot' : s.tone === 'ink' ? 'bg-ink' : 'bg-grape'}`} /></div>)}
      </div>

      <section className="mt-8">
        <div className="flex items-baseline justify-between border-b border-ink/70 pb-2"><h2 className="text-[18px] font-bold">تسليمات بانتظار القرار</h2><span className="text-[12px] text-ink-soft">الأقدم أولًا</span></div>
        {inbox.length === 0 && <p className="py-10 text-[15px] text-ink-soft">الصندوق فارغ. ستظهر هنا التسليمات فور إرسالها.</p>}
        {inbox.map((t, i) => {
          const ds = deadlineState(t.deadline); const open = openId === t.id;
          return (
            <article key={t.id} className="border-b border-border/80">
              <button type="button" onClick={() => { setOpenId(open ? null : t.id); setNote(''); }} className="register-row grid-cols-[minmax(0,1fr)_auto] w-full text-start md:grid-cols-[32px_minmax(0,1fr)_200px_auto]">
                <span className="num hidden text-[12px] text-ink-soft md:block">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="flex flex-wrap items-center gap-2"><span className="chip-grape">{categoryName(t.category)}</span>{ds !== 'none' && <span className={`chip ${ds === 'overdue' ? 'text-destructive' : ''}`}>{DEADLINE_LABEL[ds]}</span>}</span>
                  <span className="mt-1.5 block text-[17px] font-bold leading-snug">{t.title}</span>
                </span>
                <span className="hidden text-[12px] text-ink-soft md:block">سلّمها <b className="text-ink">{memberName(t.member_id)}</b><br />{t.submitted_at ? fmtDate(t.submitted_at) : ''} · {t.estimated_hours ?? '—'} ساعة · {Math.round(pph * (t.estimated_hours ?? 0))} نقطة</span>
                <span className={`chip ${open ? '' : 'bg-ink text-canvas border-ink'}`}>{open ? 'إغلاق' : 'مراجعة'}</span>
              </button>
              {open && (
                <div className="mb-6 grid gap-6 pr-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:pr-6">
                  <div className="border-r-2 border-grape pr-4 text-[14px] leading-relaxed">
                    <p className="tray-label">المطلوب</p><p className="mt-1 whitespace-pre-wrap">{t.requirements || t.description || '—'}</p>
                    {t.support_document_url && <a href={t.support_document_url} target="_blank" rel="noreferrer" dir="ltr" className="mt-3 block break-all text-grape underline">عمل العضو: {t.support_document_url}</a>}
                  </div>
                  <div className="sheet-flat p-5">
                    <div className="flex gap-2"><button data-on={mode === 'approve'} onClick={() => setMode('approve')} className="chip">اعتماد</button><button data-on={mode === 'reject'} onClick={() => setMode('reject')} className="chip">إعادة بملاحظة</button></div>
                    {mode === 'approve' && <div className="mt-4"><p className="tray-label">تقييمك من ٥</p><div className="mt-2 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setRating(n)} className={`flex h-9 w-9 items-center justify-center border text-[14px] font-bold ${n <= rating ? 'border-ink bg-ink text-canvas' : 'border-border text-ink-soft'}`}>{n}</button>)}</div></div>}
                    <label className="mt-4 block"><span className="mb-1.5 block text-[13px] font-medium">{mode === 'approve' ? 'ملاحظاتك (اختياري)' : 'سبب الإعادة (مطلوب)'}</span><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="field" /></label>
                    <button className="btn-grape mt-4 w-full" disabled={busy} onClick={() => decide(t)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{mode === 'approve' ? `اعتمد · ${Math.round(pph * (t.estimated_hours ?? 0))} نقطة` : 'أعد للعضو'}</button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </TaskLeadLayout>
  );
}
