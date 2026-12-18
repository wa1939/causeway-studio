import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import {
  useMemberPoints,
  usePointTransactions,
  usePointRules,
} from '@/hooks/useGamification';
import {
  AlertTriangle,
  Loader2,
  Target,
  Clock,
  TrendingDown,
  Calendar,
} from 'lucide-react';
import { format, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import { ar } from 'date-fns/locale';

const actionIcons: Record<string, string> = {
  checkin_attended: '💼',
  certificate_approved: '📜',
  challenges_track_entry: '🌱',
  task_completed: '✅',
  daily_login: '📅',
  profile_complete: '👤',
  attachment_uploaded: '📄',
};

export default function PointsPage() {
  const { memberId, isAdmin } = useAuth();
  const { data: totalPoints, isLoading: pointsLoading } = useMemberPoints(memberId);
  const { data: transactions, isLoading: transLoading } = usePointTransactions(
    memberId || undefined
  );
  const { data: rules } = usePointRules();

  // Admin preview mode
  if (!memberId && isAdmin) {
    return (
      <MemberLayout>
        <Card className="border-yellow-500 bg-yellow-50">
          <CardContent className="py-8 text-center">
            <Target className="h-12 w-12 mx-auto mb-4 text-yellow-600" />
            <h2 className="text-xl font-bold mb-2">وضع المعاينة</h2>
            <p className="text-muted-foreground">
              أنت تتصفح كمشرف. هذه الصفحة تعرض سجل نقاط الأعضاء.
            </p>
          </CardContent>
        </Card>
      </MemberLayout>
    );
  }

  const isLoading = pointsLoading || transLoading;

  // Calculate this week's points
  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 0 }); // Sunday
  const weekEnd = endOfWeek(now, { weekStartsOn: 0 });

  const thisWeekPoints =
    transactions
      ?.filter((t) => {
        const date = new Date(t.created_at);
        return isWithinInterval(date, { start: weekStart, end: weekEnd });
      })
      .reduce((sum, t) => sum + t.points_awarded, 0) || 0;


  // Days left in week
  const daysLeft = Math.ceil((weekEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Target className="h-8 w-8 text-primary" />
            سجل الإنتاجية
          </h1>
          <p className="text-muted-foreground">نقاط أعلى = أولوية أعلى لدى المشرفين</p>

        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Info Alert - Priority based system */}
            <Alert className="border-2 border-primary/50 bg-primary/5">
              <Target className="h-5 w-5 text-primary" />
              <AlertTitle className="text-lg text-primary">نظام النقاط</AlertTitle>
              <AlertDescription className="text-muted-foreground">
                النقاط هي لمساعدتك وتحفيزك لزيادة مهاراتك، كلما زادت نقاطك يعني أنك عملت أنشطة كثيرة تزيد من مهاراتك.
              </AlertDescription>
            </Alert>


            <Card className="border-primary">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl">نقاط هذا الأسبوع</CardTitle>
                    <CardDescription>
                      {format(weekStart, 'dd MMM', { locale: ar })} - {format(weekEnd, 'dd MMM yyyy', { locale: ar })}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      متبقي {daysLeft} أيام
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                 <div className="flex items-end justify-between">
                   <div>
                     <span className="text-5xl font-bold text-primary">
                       {thisWeekPoints}
                     </span>
                     <span className="text-2xl text-muted-foreground mr-2">نقطة</span>
                   </div>
                 </div>
              </CardContent>
            </Card>

            {/* Stats Row */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-primary/10">
                      <Target className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">نقاط هذا الأسبوع</p>
                      <p className="text-2xl font-bold">{thisWeekPoints} نقطة</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-muted">
                      <Calendar className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">إجمالي النقاط (كل الفترات)</p>
                      <p className="text-2xl font-bold">{totalPoints || 0}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* How to Earn Points */}
            <Card>
              <CardHeader>
                <CardTitle>كيف تكسب النقاط؟</CardTitle>
                <CardDescription>أنشطة تساعدك على تطوير مهاراتك وزيادة خبراتك</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {rules
                    ?.filter((r) => r.is_active && !r.is_dynamic)
                    .map((rule) => (
                      <div
                        key={rule.id}
                        className="flex items-center gap-3 p-3 rounded-lg border bg-muted/50"
                      >
                        <span className="text-2xl">{actionIcons[rule.action_slug] || '🎯'}</span>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{rule.display_name_ar}</p>
                          <p className="text-xs text-muted-foreground">تزيد من مهاراتك وخبراتك</p>
                        </div>
                        <Badge variant="secondary" className="font-bold">
                          +{rule.points_value}
                        </Badge>
                      </div>
                    ))}
                  {rules?.some((r) => r.is_dynamic) && (
                    <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/50">
                      <span className="text-2xl">✅</span>
                      <div className="flex-1">
                        <p className="font-medium text-sm">المهام</p>
                        <p className="text-xs text-muted-foreground">حسب الساعات</p>
                      </div>
                      <Badge variant="outline">ديناميكي</Badge>
                    </div>
                  )}
                </div>

              </CardContent>
            </Card>

            {/* Transaction History */}
            <Card>
              <CardHeader>
                <CardTitle>سجل النقاط</CardTitle>
                <CardDescription>آخر العمليات على رصيدك</CardDescription>
              </CardHeader>
              <CardContent>
                {transactions?.length === 0 ? (
                  <div className="text-center py-8">
                    <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive opacity-70" />
                    <p className="font-medium text-destructive">لم تحصل على أي نقاط بعد!</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      اجمع نقاطاً أكثر لرفع أولويتك لدى المشرفين.
                    </p>

                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>التاريخ</TableHead>
                        <TableHead>النشاط</TableHead>
                        <TableHead>النقاط</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions?.slice(0, 20).map((trans) => (
                        <TableRow key={trans.id}>
                          <TableCell className="text-muted-foreground">
                            {format(new Date(trans.created_at), 'dd MMM yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span>{actionIcons[trans.action_slug] || '🎯'}</span>
                              <span>{trans.reason}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="font-bold text-green-600">
                              +{trans.points_awarded}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </MemberLayout>
  );
}
