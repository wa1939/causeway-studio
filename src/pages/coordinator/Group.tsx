import { categoryLabel } from '@/lib/studioLabels';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PageHead } from '@/components/studio/Shell';
import { useMemberEngagement } from '@/hooks/useProgramAnalytics';
import { STATUS_LABELS } from '@/types/auth';

const nf = new Intl.NumberFormat('ar-SA');
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const lastSeen = (d: string | null) => { if (!d) return 'لم يدخل بعد'; const days = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000); return days === 0 ? 'اليوم' : days === 1 ? 'أمس' : `قبل ${nf.format(days)} يوم`; };

export default function CoordinatorGroup() {
  const { data: members = [] } = useMemberEngagement();
  const active = members.filter((m) => m.status === 'active');
  const quiet = members.filter((m) => ['terms_accepted', 'profile_complete', 'active'].includes(m.status) && (!m.last_login_at || m.last_login_at < daysAgo(7)));
  const [filter, setFilter] = useState<'all' | 'active' | 'quiet'>('all');

  const rows = members.filter((m) => filter === 'all' ? true : filter === 'quiet' ? quiet.includes(m) : m.status === filter);
  return (
    <AdminLayout>
      <PageHead kicker="إدارة المجموعة · مجموعتي" title={`${nf.format(members.length)} عضو في مجموعتك.`} lede="حالتهم، آخر ظهور لهم، ومن يحتاج كلمة منك هذا الأسبوع. اضغط على أي اسم لفتح ملفه." />
      <div className="grid grid-cols-3 gap-6 border-b border-ink/70 pb-6">
        {[
          { l: 'المجموعة', v: members.length, f: () => setFilter('all'), k: 'all', tone: 'grape' },
          { l: 'نشطون', v: active.length, f: () => setFilter('active'), k: 'active', tone: 'ink' },
          { l: 'يحتاجون متابعة', v: quiet.length, f: () => setFilter('quiet'), k: 'quiet', tone: 'apricot' },
        ].map((s) => <button key={s.k} type="button" onClick={s.f} className={`border-r border-border pr-4 text-start last:border-r-0 ${filter === s.k ? '' : 'opacity-70 hover:opacity-100'}`}><p className="tray-label">{s.l}</p><p className="num mt-1 text-[28px] font-bold leading-none">{s.v}</p><span className={`mt-3 block h-[3px] w-8 ${s.tone === 'apricot' ? 'bg-apricot' : s.tone === 'ink' ? 'bg-ink' : 'bg-grape'}`} /></button>)}
      </div>
      <section className="mt-8">
        <div className="hidden grid-cols-[minmax(0,1.4fr)_150px_130px_110px_120px] gap-3 border-b border-ink/70 pb-2 text-[12px] font-medium text-ink-soft md:grid">
          <span>العضو</span><span>الحالة</span><span>مجال الاهتمام</span><span>نقاط ٣٠ يوم</span><span>آخر ظهور</span>
        </div>
        {rows.length === 0 && <p className="py-10 text-[15px] text-ink-soft">لا أعضاء بهذا التصنيف الآن.</p>}
        {rows.map((m) => (
          <Link key={m.id} to={`/admin/members/${m.id}`} className="register-row grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.4fr)_150px_130px_110px_120px]">
            <span><span className="block text-[16px] font-bold">{m.name_ar || m.name_en || '—'}</span><span dir="ltr" className="block text-left text-[12px] text-ink-soft md:text-right" style={{ direction: 'ltr', textAlign: 'right' }}>{m.member_code} · {m.email}</span></span>
            <span className={`status status-${m.status}`}>{STATUS_LABELS[m.status as keyof typeof STATUS_LABELS]?.ar ?? m.status}</span>
            <span className="text-[14px] text-ink-soft">{m.category ? categoryLabel(m.category) : '—'}</span>
            <span className="num text-[14px] font-semibold">{nf.format(m.points30d)}</span>
            <span className={`text-[13px] ${quiet.includes(m) ? 'font-semibold text-destructive' : 'text-ink-soft'}`}>{lastSeen(m.last_login_at)}</span>
          </Link>
        ))}
      </section>
    </AdminLayout>
  );
}

