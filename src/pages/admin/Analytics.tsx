import { categoryLabel } from '@/lib/studioLabels';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, Download, Search } from 'lucide-react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useProgramStats, useMemberEngagement, exportEngagementCSV } from '@/hooks/useProgramAnalytics';
import { useCoordinatorUsers } from '@/hooks/useCoordinators';
import { STATUS_LABELS, TRACK_OPTIONS } from '@/types/auth';

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const formatNumber = (n?: number | null) => new Intl.NumberFormat('ar-SA').format(n ?? 0);

export default function Analytics() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [track, setTrack] = useState(params.get('track') ?? 'all');
  const [category, setCategory] = useState(params.get('category') ?? 'all');
  const [coordinator, setCoordinator] = useState('all');
  const [activity, setActivity] = useState<'all' | 'active' | 'quiet'>('all');
  const { data: rows } = useMemberEngagement();
  const { data: stats } = useProgramStats();
  const { data: coordinatorUsers } = useCoordinatorUsers();

  const categories = useMemo(() => [...new Set((rows ?? []).map((r) => r.category).filter(Boolean) as string[])].sort(), [rows]);

  const visible = useMemo(() => (rows ?? []).filter((m) => {
    const q = search.trim().toLowerCase();
    if (q && !`${m.name_ar ?? ''} ${m.name_en ?? ''} ${m.email} ${m.member_code}`.toLowerCase().includes(q)) return false;
    if (status !== 'all' && m.status !== status) return false;
    if (track !== 'all' && m.completion_track !== track) return false;
    if (category !== 'all' && m.category !== category) return false;
    if (coordinator !== 'all' && !(m.coordinator_ids ?? []).includes(coordinator)) return false;
    const activeRecently = !!m.last_login_at && m.last_login_at >= daysAgo(7);
    if (activity === 'active' && !activeRecently) return false;
    if (activity === 'quiet' && activeRecently) return false;
    return true;
  }), [rows, search, status, track, category, coordinator, activity]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="h-6 w-6 text-primary" /> تحليلات الأعضاء</h1>
          <p className="text-muted-foreground">فلترة الأعضاء حسب الحالة والمسار ومجال الاهتمام والنشاط، مع تصدير CSV.</p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          {([['إجمالي الأعضاء', stats?.total], ['نشطون', stats?.active], ['تفاعلوا هذا الأسبوع', stats?.engaged7d], ['أكملوا البرنامج', stats?.completed]] as const).map(([l, v]) => (
            <Card key={l}><CardContent className="pt-5"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold">{formatNumber(v)}</p></CardContent></Card>
          ))}
        </div>

        <Card>
          <CardContent className="pt-6 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث بالاسم أو البريد أو رقم العضو" className="pr-9" />
            </div>
            <Select value={status} onValueChange={setStatus}><SelectTrigger><SelectValue placeholder="الحالة" /></SelectTrigger><SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s].ar}</SelectItem>)}
            </SelectContent></Select>
            <Select value={track} onValueChange={setTrack}><SelectTrigger><SelectValue placeholder="المسار" /></SelectTrigger><SelectContent>
              <SelectItem value="all">كل المسارات</SelectItem>
              {TRACK_OPTIONS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent></Select>
            <Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="مجال الاهتمام" /></SelectTrigger><SelectContent>
              <SelectItem value="all">كل المجالات</SelectItem>
              {categories.map((c) => <SelectItem key={c} value={c}>{categoryLabel(c)}</SelectItem>)}
            </SelectContent></Select>
            <Select value={coordinator} onValueChange={setCoordinator}><SelectTrigger><SelectValue placeholder="المنسّق" /></SelectTrigger><SelectContent>
              <SelectItem value="all">كل المنسقين</SelectItem>
              {(coordinatorUsers ?? []).map((c) => <SelectItem key={c.user_id} value={c.user_id}>{c.email}</SelectItem>)}
            </SelectContent></Select>
            <Select value={activity} onValueChange={(v) => setActivity(v as typeof activity)}><SelectTrigger><SelectValue placeholder="النشاط" /></SelectTrigger><SelectContent>
              <SelectItem value="all">كل الأنشطة</SelectItem><SelectItem value="active">نشط خلال ٧ أيام</SelectItem><SelectItem value="quiet">لم يتفاعل منذ ٧ أيام</SelectItem>
            </SelectContent></Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">الأعضاء <Badge variant="secondary" className="ml-2">{formatNumber(visible.length)}</Badge></CardTitle>
            <CardDescription>نتيجة الفلاتر الحالية. اضغط على اسم العضو لفتح ملفه.</CardDescription>
            <div><Button variant="outline" size="sm" onClick={() => exportEngagementCSV(visible, coordinatorUsers)} disabled={!visible.length}><Download className="h-4 w-4 ml-2" /> تصدير CSV</Button></div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>العضو</TableHead><TableHead>الحالة</TableHead><TableHead>المجموعة</TableHead><TableHead>مجال الاهتمام</TableHead>
                  <TableHead className="text-left">نقاط ٣٠ يوم</TableHead><TableHead className="text-left">نقاط ٧ أيام</TableHead><TableHead className="text-left">ساعات المهام</TableHead><TableHead>آخر دخول</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">لا توجد نتائج بهذه الفلاتر.</TableCell></TableRow>}
                {visible.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell><Link to={`/admin/members/${m.id}`} className="font-medium hover:text-primary">{m.name_ar || m.name_en || '—'}<span className="block text-xs text-muted-foreground">{m.member_code} · {m.email}</span></Link></TableCell>
                    <TableCell><Badge variant="secondary">{STATUS_LABELS[m.status as keyof typeof STATUS_LABELS]?.ar ?? m.status}</Badge></TableCell>
                    <TableCell>{m.entity || '—'}</TableCell><TableCell>{m.category ? categoryLabel(m.category) : '—'}</TableCell>
                    <TableCell className="text-left">{formatNumber(m.points30d)}</TableCell><TableCell className="text-left">{formatNumber(m.points7d)}</TableCell><TableCell className="text-left">{formatNumber(m.hours7d)}</TableCell>
                    <TableCell>{m.last_login_at ? new Date(m.last_login_at).toLocaleDateString('ar-SA') : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
