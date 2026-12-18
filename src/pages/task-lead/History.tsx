import { useState, useMemo } from 'react';
import { TaskLeadLayout } from '@/components/layout/TaskLeadLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTasks, useCategories } from '@/hooks/useGamification';
import { useMembersInfo } from '@/hooks/useTaskUserInfo';
import { useAuth } from '@/contexts/AuthContext';
import { Star, Search, Filter, Download, Eye, Calendar, Clock, CheckCircle, AlertTriangle, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const toSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '_');

export default function TaskLeadHistory() {
  const { user } = useAuth();
  const { data: tasks } = useTasks();
  const { data: categories } = useCategories();

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [detailTask, setDetailTask] = useState<any>(null);

  // Filter tasks to only show this task_lead's tasks that are completed/rejected/cancelled
  const historyTasks = useMemo(() =>
    tasks?.filter(t =>
      t.assigned_by === user?.id && (t.status === 'approved' || t.status === 'rejected' || t.status === 'cancelled')
    ) || [],
    [tasks, user?.id]
  );

  const memberIds = useMemo(() =>
    historyTasks.map(t => t.member_id).filter(Boolean) as string[],
    [historyTasks]
  );

  const { data: membersInfo } = useMembersInfo(memberIds);

  const filteredTasks = historyTasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase()) ||
      (task.lessons_learned?.toLowerCase().includes(search.toLowerCase())) ||
      (task.challenges?.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = filterCategory === 'all' || task.category === filterCategory;
    const matchesStatus = filterStatus === 'all' || task.status === filterStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const getMemberName = (memberId: string | null) => {
    if (!memberId) return 'غير محدد';
    const info = membersInfo?.[memberId];
    return info?.name_ar || info?.name_en || info?.email || 'غير معروف';
  };

  const getMemberEmail = (memberId: string | null) => {
    if (!memberId) return null;
    return membersInfo?.[memberId]?.email;
  };

  const getCategoryName = (slug: string) =>
    categories?.find(j => toSlug(j.name_en) === slug)?.name_ar || slug;

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'approved': return 'مكتمل';
      case 'rejected': return 'مرفوضة';
      case 'cancelled': return 'ملغاة';
      default: return status;
    }
  };

  const getStatusVariant = (status: string): 'default' | 'destructive' | 'secondary' => {
    switch (status) {
      case 'approved': return 'default';
      case 'rejected': return 'destructive';
      case 'cancelled': return 'secondary';
      default: return 'secondary';
    }
  };

  // Member performance
  const memberPerformance = useMemo(() => {
    const perfMap = new Map<string, { completedTasks: number; totalRating: number; ratedCount: number; totalPoints: number }>();

    historyTasks.filter(t => t.status === 'approved' && t.member_id).forEach(t => {
      const pid = t.member_id!;
      const existing = perfMap.get(pid) || { completedTasks: 0, totalRating: 0, ratedCount: 0, totalPoints: 0 };
      existing.completedTasks++;
      existing.totalPoints += t.points_awarded || 0;
      if (t.task_lead_rating) {
        existing.totalRating += t.task_lead_rating;
        existing.ratedCount++;
      }
      perfMap.set(pid, existing);
    });

    return Array.from(perfMap.entries()).map(([pid, stats]) => ({
      memberId: pid,
      name: getMemberName(pid),
      email: getMemberEmail(pid),
      completedTasks: stats.completedTasks,
      avgRating: stats.ratedCount > 0 ? stats.totalRating / stats.ratedCount : 0,
      totalPoints: stats.totalPoints,
    })).sort((a, b) => b.avgRating - a.avgRating);
  }, [historyTasks, membersInfo]);

  // Export to Excel
  const handleExport = () => {
    const headers = ['البند', 'أسماء الأعضاء', 'حالة الطلب', 'حالة الشخص', 'التقييم', 'النقاط', 'التحديات', 'الدروس المستفادة', 'ملاحظات', 'التاريخ'];
    const rows = filteredTasks.map(task => [
      task.title,
      getMemberName(task.member_id),
      getStatusLabel(task.status),
      task.member_id ? 'معروف' : 'غير معروف',
      task.task_lead_rating ? `${task.task_lead_rating}/5` : '-',
      task.points_awarded || '-',
      task.challenges || '-',
      task.lessons_learned || '-',
      task.rating_notes || '-',
      task.approved_at ? format(new Date(task.approved_at), 'dd/MM/yyyy') : '-',
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير_متابعة_المهام_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TaskLeadLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">السجل والتقييمات</h1>
            <p className="text-muted-foreground">سجل المهام المكتملة وتقييمات الأعضاء</p>
          </div>
          <Button variant="outline" onClick={handleExport} disabled={filteredTasks.length === 0}>
            <Download className="ml-2 h-4 w-4" />
            تصدير التقرير
          </Button>
        </div>

        {/* Top Performers */}
        {memberPerformance.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-5 w-5 text-yellow-500" />
                أفضل الأعضاء أداءً
              </CardTitle>
              <CardDescription>ترتيب الأعضاء حسب متوسط التقييم</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {memberPerformance.slice(0, 6).map((perf, index) => (
                  <div key={perf.memberId} className="flex items-center gap-4 rounded-lg border p-4">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full ${
                      index === 0 ? 'bg-yellow-100 text-yellow-700' :
                      index === 1 ? 'bg-gray-100 text-gray-700' :
                      index === 2 ? 'bg-amber-100 text-amber-700' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      #{index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{perf.name}</p>
                      {perf.email && <p className="text-xs text-muted-foreground">{perf.email}</p>}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{perf.completedTasks} مهمة</span>
                        <span>•</span>
                        <span>{perf.totalPoints} نقطة</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="font-bold">{perf.avgRating.toFixed(1)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              فلترة السجل
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="البحث في المهام والدروس والتحديات..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pr-10"
                />
              </div>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="التخصص" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع التخصصات</SelectItem>
                  {categories?.map((jf) => (
                    <SelectItem key={jf.id} value={toSlug(jf.name_en)}>{jf.name_ar}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="الحالة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="approved">مكتملة</SelectItem>
                  <SelectItem value="rejected">مرفوضة</SelectItem>
                  <SelectItem value="cancelled">ملغاة</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* History Table */}
        <Card>
          <CardHeader>
            <CardTitle>سجل المهام ({filteredTasks.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredTasks.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                لا توجد مهام مكتملة
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المهمة</TableHead>
                    <TableHead>العضو</TableHead>
                    <TableHead>التخصص</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التقييم</TableHead>
                    <TableHead>النقاط</TableHead>
                    <TableHead>التاريخ</TableHead>
                    <TableHead>تفاصيل</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{task.title}</p>
                          {task.challenges && (
                            <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              تحديات مسجلة
                            </p>
                          )}
                          {task.lessons_learned && (
                            <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                              <BookOpen className="h-3 w-3" />
                              دروس مستفادة
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{getMemberName(task.member_id)}</p>
                          {getMemberEmail(task.member_id) && (
                            <p className="text-xs text-muted-foreground">
                              {getMemberEmail(task.member_id)}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getCategoryName(task.category)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(task.status)}>
                          {getStatusLabel(task.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {task.task_lead_rating ? (
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-4 w-4 ${
                                  star <= task.task_lead_rating!
                                    ? 'fill-yellow-400 text-yellow-400'
                                    : 'text-muted'
                                }`}
                              />
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {task.points_awarded ? (
                          <Badge variant="secondary">{task.points_awarded}</Badge>
                        ) : '-'}
                      </TableCell>
                      <TableCell>
                        {task.approved_at
                          ? format(new Date(task.approved_at), 'dd MMM yyyy', { locale: ar })
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => setDetailTask(task)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Task Detail Dialog */}
        <Dialog open={!!detailTask} onOpenChange={() => setDetailTask(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{detailTask?.title}</DialogTitle>
              <DialogDescription>{detailTask && getCategoryName(detailTask.category)}</DialogDescription>
            </DialogHeader>
            {detailTask && (
              <div className="space-y-6">
                {/* Status & Rating */}
                <div className="flex items-center gap-4">
                  <Badge variant={getStatusVariant(detailTask.status)} className="text-sm">
                    {getStatusLabel(detailTask.status)}
                  </Badge>
                  {detailTask.task_lead_rating && (
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star key={star} className={`h-5 w-5 ${star <= detailTask.task_lead_rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted'}`} />
                      ))}
                    </div>
                  )}
                  {detailTask.points_awarded > 0 && (
                    <Badge variant="secondary">{detailTask.points_awarded} نقطة</Badge>
                  )}
                </div>

                {/* Member */}
                <div className="rounded-lg border p-4">
                  <h4 className="font-medium mb-2">العضو</h4>
                  <p className="text-sm">{getMemberName(detailTask.member_id)}</p>
                  {getMemberEmail(detailTask.member_id) && (
                    <p className="text-xs text-muted-foreground">{getMemberEmail(detailTask.member_id)}</p>
                  )}
                </div>

                {/* Timeline */}
                <div className="rounded-lg border p-4">
                  <h4 className="font-medium mb-3">الجدول الزمني</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">تاريخ الإنشاء:</span>
                      <span>{format(new Date(detailTask.created_at), 'dd MMM yyyy HH:mm', { locale: ar })}</span>
                    </div>
                    {detailTask.claimed_at && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">تاريخ المطالبة:</span>
                        <span>{format(new Date(detailTask.claimed_at), 'dd MMM yyyy HH:mm', { locale: ar })}</span>
                      </div>
                    )}
                    {detailTask.submitted_at && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">تاريخ التسليم:</span>
                        <span>{format(new Date(detailTask.submitted_at), 'dd MMM yyyy HH:mm', { locale: ar })}</span>
                      </div>
                    )}
                    {detailTask.approved_at && (
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <span className="text-muted-foreground">تاريخ الاعتماد:</span>
                        <span>{format(new Date(detailTask.approved_at), 'dd MMM yyyy HH:mm', { locale: ar })}</span>
                      </div>
                    )}
                    {detailTask.deadline && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-orange-500" />
                        <span className="text-muted-foreground">الموعد النهائي:</span>
                        <span>{format(new Date(detailTask.deadline), 'dd MMM yyyy', { locale: ar })}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Description & Requirements */}
                {(detailTask.description || detailTask.requirements) && (
                  <div className="rounded-lg border p-4">
                    <h4 className="font-medium mb-2">الوصف والمتطلبات</h4>
                    {detailTask.description && <p className="text-sm mb-2">{detailTask.description}</p>}
                    {detailTask.requirements && (
                      <div>
                        <span className="text-xs font-medium text-muted-foreground">المتطلبات:</span>
                        <p className="text-sm">{detailTask.requirements}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Challenges */}
                {detailTask.challenges && (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
                    <h4 className="font-medium mb-2 flex items-center gap-2 text-orange-800">
                      <AlertTriangle className="h-4 w-4" />
                      التحديات والمخاطر
                    </h4>
                    <p className="text-sm text-orange-900">{detailTask.challenges}</p>
                  </div>
                )}

                {/* Lessons Learned */}
                {detailTask.lessons_learned && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                    <h4 className="font-medium mb-2 flex items-center gap-2 text-blue-800">
                      <BookOpen className="h-4 w-4" />
                      الدروس المستفادة
                    </h4>
                    <p className="text-sm text-blue-900">{detailTask.lessons_learned}</p>
                  </div>
                )}

                {/* Rating Notes / Rejection Reason */}
                {detailTask.rating_notes && (
                  <div className="rounded-lg border p-4">
                    <h4 className="font-medium mb-2">ملاحظات التقييم</h4>
                    <p className="text-sm">{detailTask.rating_notes}</p>
                  </div>
                )}
                {detailTask.rejection_reason && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                    <h4 className="font-medium mb-2 text-red-800">سبب الرفض</h4>
                    <p className="text-sm text-red-900">{detailTask.rejection_reason}</p>
                  </div>
                )}

                {/* Support Document */}
                {detailTask.support_document_url && (
                  <div className="rounded-lg border p-4">
                    <a href={detailTask.support_document_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      عرض المستند الداعم ↗
                    </a>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </TaskLeadLayout>
  );
}
