import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Shell, Tray, type NavGroup } from '@/components/studio/Shell';
import { useTasks } from '@/hooks/useGamification';

const groups: NavGroup[] = [
  { title: 'مكتب المراجعة', items: [{ href: '/task-lead', label: 'صندوق المراجعة' }, { href: '/task-lead/tasks', label: 'مهامي المنشورة' }, { href: '/task-lead/history', label: 'الأرشيف' }] },
];

export function TaskLeadLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { data: allTasks = [] } = useTasks();
  const mine = allTasks.filter((t) => t.assigned_by === user?.id);
  const waiting = mine.filter((t) => t.status === 'submitted').length;
  const running = mine.filter((t) => ['claimed', 'in_progress'].includes(t.status)).length;
  const tray = (
    <div className="space-y-6">
      <Tray title="طلبات المراجعة">
        <div className="tray-item"><span className="text-[14px]">تسليمات تنتظرك</span><span className="num font-semibold">{waiting}</span></div>
        <div className="tray-item"><span className="text-[14px]">قيد التنفيذ</span><span className="num font-semibold">{running}</span></div>
        <Link to="/task-lead" className="btn-line mt-4 w-full">فتح الصندوق</Link>
      </Tray>
      <Tray title="الأرشيف">
        <Link to="/task-lead/history" className="index-link"><span>سجلّ التقييمات</span></Link>
        <Link to="/task-lead/tasks" className="index-link"><span>كل مهامي</span></Link>
      </Tray>
    </div>
  );
  return <Shell scope="مكتب المراجعة" groups={groups} tray={tray}>{children}</Shell>;
}
