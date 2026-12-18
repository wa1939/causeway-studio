import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Shell, Tray, type NavGroup } from '@/components/studio/Shell';
import { useTaskStats } from '@/hooks/useProgramAnalytics';

const allNavItems = { adminOnly: ['/admin/users', '/admin/import', '/admin/gamification', '/admin/settings'], coordinatorOnly: ['/coordinator'] };

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, isCoordinator } = useAuth();
  const { data: taskStats } = useTaskStats();
  const visible = (href: string) => {
    if (isAdmin) return true;
    if (allNavItems.adminOnly.includes(href)) return false;
    if (allNavItems.coordinatorOnly.includes(href)) return !!isCoordinator;
    return true;
  };
  const def: NavGroup[] = [
    { title: 'السجلّات', items: [{ href: '/admin', label: 'إدارة الاستوديو' }, { href: '/coordinator', label: 'مجموعتي' }, { href: '/admin/members', label: 'سجلّ الأعضاء' }, { href: '/admin/tasks', label: 'سجلّ المهام' }] },
    { title: 'القراءات', items: [{ href: '/admin/analytics', label: 'التحليلات' }, { href: '/admin/costs', label: 'الميزانية' }] },
    { title: 'الإدارة', items: [{ href: '/admin/users', label: 'المستخدمون والأدوار' }, { href: '/admin/import', label: 'الاستيراد' }, { href: '/admin/gamification', label: 'النقاط والإنجازات' }, { href: '/admin/settings', label: 'الإعدادات' }] },
  ].map((g) => ({ ...g, items: g.items.filter((i) => visible(i.href)) })).filter((g) => g.items.length);
  const tray = (
    <div className="space-y-6">
      <Tray title="طوابير العمل">
        <div className="tray-item"><span className="text-[14px]">بانتظار المراجعة</span><span className="num font-semibold">{taskStats?.submitted ?? 0}</span></div>
        <div className="tray-item"><span className="text-[14px]">قيد التنفيذ</span><span className="num font-semibold">{taskStats?.inProgress ?? 0}</span></div>
        <div className="tray-item"><span className="text-[14px]">متاحة</span><span className="num font-semibold">{taskStats?.available ?? 0}</span></div>
        <Link to="/admin/tasks" className="btn-line mt-4 w-full">فتح سجلّ المهام</Link>
      </Tray>
      <Tray title="الملفات">
        <Link to="/admin/import" className="index-link"><span>استيراد الأعضاء</span></Link>
        <Link to="/admin/members" className="index-link"><span>ملفات الأعضاء</span></Link>
      </Tray>
    </div>
  );
  return <Shell scope={isAdmin ? 'إدارة الاستوديو' : 'إدارة المجموعة'} groups={def} tray={tray} previewLink={{ href: '/member', label: 'معاينة كعضو' }}>{children}</Shell>;
}
