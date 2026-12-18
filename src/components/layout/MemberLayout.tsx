import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Shell, Tray, type NavGroup } from '@/components/studio/Shell';
import { AnnouncementPopup } from '@/components/member/AnnouncementPopup';
import { useMyTasks, useMemberPoints } from '@/hooks/useGamification';

const groups: NavGroup[] = [
  { title: 'الاستوديو', items: [{ href: '/member', label: 'مساحتي' }, { href: '/member/tasks', label: 'المهام' }, { href: '/member/tracks', label: 'المسارات' }, { href: '/member/development-plan', label: 'خطتي' }] },
  { title: 'المراجعات والمتابعة', items: [{ href: '/member/checkins', label: 'سجلات المتابعة' }, { href: '/member/sessions', label: 'جلسة تدريبية' }] },
  { title: 'الأرشيف والملفات', items: [{ href: '/member/documents', label: 'ملفاتي' }, { href: '/member/learning', label: 'الأنشطة التعليمية' }, { href: '/member/points', label: 'نقاطي' }, { href: '/member/profile', label: 'ملفي' }] },
];

export function MemberLayout({ children }: { children: React.ReactNode }) {
  const { memberId } = useAuth();
  const { data: myTasks = [] } = useMyTasks(memberId || undefined);
  const { data: points } = useMemberPoints(memberId);
  const inflight = myTasks.filter((t) => ['claimed', 'in_progress'].includes(t.status));
  const waiting = myTasks.filter((t) => t.status === 'submitted');
  const tray = (
    <div className="space-y-6">
      <Tray title="مهام قيد العمل">
        <div className="tray-item"><span className="text-[14px]">قيد العمل</span><span className="num font-semibold">{inflight.length}</span></div>
        <div className="tray-item"><span className="text-[14px]">بانتظار المراجعة</span><span className="num font-semibold">{waiting.length}</span></div>
        <div className="tray-item"><span className="text-[14px]">رصيد النقاط</span><span className="num font-semibold">{points ?? 0}</span></div>
        <Link to="/member/tasks" className="btn-line mt-4 w-full">فتح المهام</Link>
      </Tray>
      <Tray title="اختصارات">
        <Link to="/member/development-plan" className="index-link"><span>خطتي</span></Link>
        <Link to="/member/documents" className="index-link"><span>ملفاتي وتسليماتي</span></Link>
        <Link to="/member/profile" className="index-link"><span>ملفي</span></Link>
      </Tray>
    </div>
  );
  return (
    <>
      <AnnouncementPopup />
      <Shell scope="مساحة العضو" groups={groups} tray={tray}>{children}</Shell>
    </>
  );
}
