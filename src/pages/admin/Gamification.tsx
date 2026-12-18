import { useState, useEffect } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  usePointRules,
  useUpdatePointRule,
  useCertificates,
  useApproveCertificate,
  useRejectCertificate,
  useTasks,
  useApproveTask,
  useRejectTask,
  useCreateTask,
  useCategories,
  usePointTransactions,
  usePointsResetLog,
  useResetMonthlyPoints,
} from '@/hooks/useGamification';
import { useCostSettings } from '@/hooks/useCosts';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  Trophy,
  Award,
  FileCheck,
  ClipboardCheck,
  Save,
  Check,
  X,
  Loader2,
  ExternalLink,
  History,
  RotateCcw,
  AlertTriangle,
  Plus,
  Star,
  Briefcase,
  Users,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const categoryLabels: Record<string, string> = {
  general: 'عام',
  engagement: 'مشاركة',
  learning: 'التعلم',
  track: 'المسارات',
  tasks: 'المهام',
  onboarding: 'الإعداد',
};

const statusLabels: Record<string, string> = {
  available: 'متاح',
  claimed: 'محجوز',
  in_progress: 'قيد التنفيذ',
  submitted: 'مقدم للمراجعة',
  approved: 'معتمد',
  rejected: 'مرفوض',
};

export default function GamificationPage() {
  const { user } = useAuth();
  const { data: rules, isLoading: rulesLoading } = usePointRules();
  const { data: certificates, isLoading: certsLoading } = useCertificates();
  const { data: tasks, isLoading: tasksLoading } = useTasks();
  const { data: transactions, isLoading: transLoading } = usePointTransactions();
  const { data: resetLog } = usePointsResetLog();
  const { data: costSettings } = useCostSettings();
  const { data: categories } = useCategories();
  const updateRule = useUpdatePointRule();
  const approveCert = useApproveCertificate();
  const rejectCert = useRejectCertificate();
  const approveTask = useApproveTask();
  const rejectTask = useRejectTask();
  const createTask = useCreateTask();
  const resetPoints = useResetMonthlyPoints();

  const [editingRule, setEditingRule] = useState<{ id: string; value: string } | null>(null);
  const [rejectDialog, setRejectDialog] = useState<{ type: 'cert' | 'task'; id: string } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [resetDialog, setResetDialog] = useState(false);
  const [resetNotes, setResetNotes] = useState('');
  const [createTaskDialog, setCreateTaskDialog] = useState(false);
  const [approveTaskDialog, setApproveTaskDialog] = useState<string | null>(null);
  const [leadRating, setTaskLeadRating] = useState(3);
  const [ratingNotes, setRatingNotes] = useState('');
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    requirements: '',
    category: 'general',
    estimated_hours: 1,
    deadline: '',
  });

  // Signed URLs for certificates
  const [certSignedUrls, setCertSignedUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const resolveUrls = async () => {
      if (!certificates) return;
      const entries: [string, string][] = [];

      for (const cert of certificates) {
        const url = cert.certificate_url;
        if (!url) {
          entries.push([cert.id, '']);
          continue;
        }

        if (url.startsWith('http')) {
          entries.push([cert.id, url]);
          continue;
        }

        const { data, error } = await supabase.storage.from('attachments').createSignedUrl(url, 60 * 60 * 24);
        if (!error && data?.signedUrl) {
          entries.push([cert.id, data.signedUrl]);
        } else {
          entries.push([cert.id, '']);
        }
      }

      setCertSignedUrls(Object.fromEntries(entries));
    };

    resolveUrls();
  }, [certificates]);

  // Get hourly rate from cost settings
  const hourlyRate = costSettings?.find((s) => s.setting_key === 'points_per_hour')?.setting_value || 10;

  const handleSaveRule = async () => {
    if (!editingRule) return;
    try {
      await updateRule.mutateAsync({
        id: editingRule.id,
        points_value: Number(editingRule.value),
      });
      toast.success('تم تحديث قيمة النقاط');
      setEditingRule(null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر التحديث';
      toast.error(message);
    }
  };

  const handleApproveCertificate = async (id: string) => {
    try {
      await approveCert.mutateAsync({ id, approved_by: user?.id || '' });
      toast.success('تم اعتماد الشهادة ومنح النقاط');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر الاعتماد';
      toast.error(message);
    }
  };

  const handleApproveTask = async () => {
    if (!approveTaskDialog) return;
    try {
      await approveTask.mutateAsync({
        taskId: approveTaskDialog,
        approved_by: user?.id || '',
        points_per_hour: Number(hourlyRate),
        task_lead_rating: leadRating,
        rating_notes: ratingNotes || undefined,
      });
      toast.success('تم اعتماد المهمة ومنح النقاط');
      setApproveTaskDialog(null);
      setTaskLeadRating(3);
      setRatingNotes('');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر الاعتماد';
      toast.error(message);
    }
  };

  const handleReject = async () => {
    if (!rejectDialog || !rejectionReason.trim()) {
      toast.error('الرجاء إدخال سبب الرفض');
      return;
    }

    try {
      if (rejectDialog.type === 'cert') {
        await rejectCert.mutateAsync({ id: rejectDialog.id, rejection_reason: rejectionReason });
      } else {
        await rejectTask.mutateAsync({ taskId: rejectDialog.id, rejection_reason: rejectionReason });
      }
      toast.success('تم الرفض');
      setRejectDialog(null);
      setRejectionReason('');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر الرفض';
      toast.error(message);
    }
  };

  const handleResetPoints = async () => {
    if (!user?.id) return;
    try {
      const result = await resetPoints.mutateAsync({ userId: user.id, notes: resetNotes });
      toast.success(`تم إعادة تعيين النقاط! (${result.totalTransactions} عملية، ${result.totalPoints} نقطة)`);
      setResetDialog(false);
      setResetNotes('');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إعادة التعيين';
      toast.error(message);
    }
  };

  const handleCreateTask = async () => {
    if (!newTask.title.trim() || !newTask.category) {
      toast.error('الرجاء ملء الحقول المطلوبة');
      return;
    }
    try {
      await createTask.mutateAsync({
        ...newTask,
        assigned_by: user?.id,
        deadline: newTask.deadline || undefined,
      });
      toast.success('تم إنشاء المهمة في مجمع المهام');
      setCreateTaskDialog(false);
      setNewTask({
        title: '',
        description: '',
        requirements: '',
        category: 'general',
        estimated_hours: 1,
        deadline: '',
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'تعذر إنشاء المهمة';
      toast.error(message);
    }
  };

  const pendingCertificates = certificates?.filter((c) => c.status === 'pending') || [];
  const pendingTasks = tasks?.filter((t) => t.status === 'submitted') || [];
  const totalActivePoints = transactions?.reduce((sum, t) => sum + t.points_awarded, 0) || 0;

  const currentTask = tasks?.find((t) => t.id === approveTaskDialog);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Trophy className="h-8 w-8 text-yellow-500" />
              نظام النقاط والمكافآت
            </h1>
            <p className="text-muted-foreground">إدارة قواعد النقاط والموافقات ومجمع المهام</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              onClick={() => setResetDialog(true)}
              className="flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              إعادة تعيين الشهر
            </Button>
            {pendingCertificates.length > 0 && (
              <Badge variant="destructive" className="text-sm">
                {pendingCertificates.length} شهادات بانتظار الموافقة
              </Badge>
            )}
            {pendingTasks.length > 0 && (
              <Badge variant="destructive" className="text-sm">
                {pendingTasks.length} مهام بانتظار الموافقة
              </Badge>
            )}
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">إجمالي النقاط الحالية</p>
                <p className="text-3xl font-bold text-primary">{totalActivePoints}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">المهام في المجمع</p>
                <p className="text-3xl font-bold">{tasks?.filter(t => t.status === 'available').length || 0}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">العمليات النشطة</p>
                <p className="text-3xl font-bold">{transactions?.length || 0}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">آخر إعادة تعيين</p>
                <p className="text-lg font-bold">
                  {resetLog?.[0]
                    ? format(new Date(resetLog[0].reset_at), 'dd MMM yyyy', { locale: ar })
                    : 'لم يتم بعد'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="tasks" className="space-y-4">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="tasks" className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4" />
              مجمع المهام
              {pendingTasks.length > 0 && (
                <Badge variant="destructive" className="mr-1 h-5 w-5 p-0 flex items-center justify-center">
                  {pendingTasks.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="rules" className="flex items-center gap-2">
              <Award className="h-4 w-4" />
              قواعد النقاط
            </TabsTrigger>
            <TabsTrigger value="certificates" className="flex items-center gap-2">
              <FileCheck className="h-4 w-4" />
              الشهادات
              {pendingCertificates.length > 0 && (
                <Badge variant="destructive" className="mr-1 h-5 w-5 p-0 flex items-center justify-center">
                  {pendingCertificates.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              سجل النقاط
            </TabsTrigger>
            <TabsTrigger value="resets" className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4" />
              سجل التعيينات
            </TabsTrigger>
          </TabsList>

          {/* Task Pool Tab */}
          <TabsContent value="tasks">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>مجمع المهام</CardTitle>
                    <CardDescription>
                      أنشئ مهام جديدة وراجع المهام المقدمة. النقاط = (الساعات × معدل الساعة: {hourlyRate})
                    </CardDescription>
                  </div>
                  <Button onClick={() => setCreateTaskDialog(true)}>
                    <Plus className="ml-2 h-4 w-4" />
                    إنشاء مهمة جديدة
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {tasksLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : tasks?.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>لا توجد مهام في المجمع</p>
                    <p className="text-sm">أنشئ مهمة جديدة لتظهر للعضوين</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>المهمة</TableHead>
                        <TableHead>التخصص</TableHead>
                        <TableHead>العضو</TableHead>
                        <TableHead>الساعات</TableHead>
                        <TableHead>النقاط</TableHead>
                        <TableHead>الحالة</TableHead>
                        <TableHead>التقييم</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks?.map((task) => (
                        <TableRow key={task.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{task.title}</p>
                              {task.description && (
                                <p className="text-xs text-muted-foreground line-clamp-1">
                                  {task.description}
                                </p>
                              )}
                              {task.support_document_url && (
                                <a
                                  href={task.support_document_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  المستند الداعم
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {categories?.find(f => f.name_en.toLowerCase().replace(/\s+/g, '_') === task.category)?.name_ar || task.category}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {task.member_id ? (
                              <Badge variant="secondary">
                                <Users className="h-3 w-3 ml-1" />
                                محجوز
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>{task.estimated_hours} ساعة</TableCell>
                          <TableCell className="font-bold text-primary">
                            {task.status === 'approved'
                              ? task.points_awarded
                              : `~${Math.round(Number(task.estimated_hours) * Number(hourlyRate))}`}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                task.status === 'approved'
                                  ? 'default'
                                  : task.status === 'rejected'
                                  ? 'destructive'
                                  : task.status === 'submitted'
                                  ? 'secondary'
                                  : 'outline'
                              }
                            >
                              {statusLabels[task.status] || task.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {task.task_lead_rating ? (
                              <div className="flex items-center gap-1">
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`h-3 w-3 ${i < task.task_lead_rating! ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground'}`}
                                  />
                                ))}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {task.status === 'submitted' && (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => setApproveTaskDialog(task.id)}
                                  disabled={approveTask.isPending}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setRejectDialog({ type: 'task', id: task.id })}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Point Rules Tab */}
          <TabsContent value="rules">
            <Card>
              <CardHeader>
                <CardTitle>قواعد النقاط</CardTitle>
                <CardDescription>
                  قم بتعديل قيم النقاط لكل نشاط. القيم الديناميكية يتم حسابها تلقائياً.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {rulesLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>النشاط</TableHead>
                        <TableHead>التصنيف</TableHead>
                        <TableHead>النقاط</TableHead>
                        <TableHead>النوع</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules?.map((rule) => (
                        <TableRow key={rule.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{rule.display_name_ar}</p>
                              <p className="text-xs text-muted-foreground">{rule.action_slug}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {categoryLabels[rule.category] || rule.category}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {editingRule?.id === rule.id ? (
                              <Input
                                type="number"
                                value={editingRule.value}
                                onChange={(e) =>
                                  setEditingRule({ ...editingRule, value: e.target.value })
                                }
                                className="w-24"
                              />
                            ) : (
                              <span className="font-bold text-primary">
                                {rule.is_dynamic ? 'ديناميكي' : rule.points_value}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={rule.is_dynamic ? 'secondary' : 'default'}>
                              {rule.is_dynamic ? 'متغير' : 'ثابت'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {!rule.is_dynamic && (
                              <>
                                {editingRule?.id === rule.id ? (
                                  <div className="flex gap-1">
                                    <Button size="sm" onClick={handleSaveRule}>
                                      <Save className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setEditingRule(null)}
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setEditingRule({
                                        id: rule.id,
                                        value: rule.points_value.toString(),
                                      })
                                    }
                                  >
                                    تعديل
                                  </Button>
                                )}
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Certificates Tab */}
          <TabsContent value="certificates">
            <Card>
              <CardHeader>
                <CardTitle>الشهادات المرفوعة</CardTitle>
                <CardDescription>
                  قم بمراجعة واعتماد الشهادات المقدمة من الأعضاء
                </CardDescription>
              </CardHeader>
              <CardContent>
                {certsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : certificates?.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">لا توجد شهادات</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>اسم الشهادة</TableHead>
                        <TableHead>الجهة المانحة</TableHead>
                        <TableHead>تاريخ الرفع</TableHead>
                        <TableHead>الحالة</TableHead>
                        <TableHead>النقاط</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                    {certificates?.map((cert) => {
                        const signedUrl = certSignedUrls[cert.id];
                        const hasValidUrl = signedUrl && signedUrl.length > 0;
                        const isUrlLoading = cert.certificate_url && signedUrl === undefined;

                        return (
                          <TableRow key={cert.id}>
                            <TableCell>
                              {isUrlLoading ? (
                                <span className="flex items-center gap-1 text-muted-foreground">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  {cert.certificate_name}
                                </span>
                              ) : hasValidUrl ? (
                                <a
                                  href={signedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-primary hover:underline"
                                >
                                  {cert.certificate_name}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <span className="text-foreground">
                                  {cert.certificate_name}
                                  {cert.certificate_url && (
                                    <span className="text-xs text-destructive mr-2">(الملف غير متوفر)</span>
                                  )}
                                </span>
                              )}
                            </TableCell>
                          <TableCell>{cert.issuing_organization || '—'}</TableCell>
                          <TableCell>
                            {format(new Date(cert.created_at), 'dd MMM yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                cert.status === 'approved'
                                  ? 'default'
                                  : cert.status === 'rejected'
                                  ? 'destructive'
                                  : 'secondary'
                              }
                            >
                              {cert.status === 'approved'
                                ? 'معتمد'
                                : cert.status === 'rejected'
                                ? 'مرفوض'
                                : 'قيد المراجعة'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-primary">
                            {cert.points_awarded || '—'}
                          </TableCell>
                          <TableCell>
                            {cert.status === 'pending' && (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => handleApproveCertificate(cert.id)}
                                  disabled={approveCert.isPending}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setRejectDialog({ type: 'cert', id: cert.id })}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transaction History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>سجل النقاط</CardTitle>
                <CardDescription>جميع عمليات منح النقاط</CardDescription>
              </CardHeader>
              <CardContent>
                {transLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : transactions?.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">لا توجد سجلات</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>التاريخ</TableHead>
                        <TableHead>السبب</TableHead>
                        <TableHead>النوع</TableHead>
                        <TableHead>النقاط</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions?.slice(0, 50).map((trans) => (
                        <TableRow key={trans.id}>
                          <TableCell>
                            {format(new Date(trans.created_at), 'dd MMM yyyy HH:mm', {
                              locale: ar,
                            })}
                          </TableCell>
                          <TableCell>{trans.reason}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{trans.action_slug}</Badge>
                          </TableCell>
                          <TableCell className="font-bold text-green-600">
                            +{trans.points_awarded}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reset Log Tab */}
          <TabsContent value="resets">
            <Card>
              <CardHeader>
                <CardTitle>سجل إعادة التعيين</CardTitle>
                <CardDescription>تاريخ جميع عمليات إعادة تعيين النقاط الشهرية</CardDescription>
              </CardHeader>
              <CardContent>
                {resetLog?.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">لا توجد عمليات إعادة تعيين</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>التاريخ</TableHead>
                        <TableHead>الشهر</TableHead>
                        <TableHead>العمليات</TableHead>
                        <TableHead>النقاط</TableHead>
                        <TableHead>ملاحظات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {resetLog?.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>
                            {format(new Date(log.reset_at), 'dd MMM yyyy HH:mm', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            {format(new Date(log.period_month), 'MMMM yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>{log.total_transactions_archived}</TableCell>
                          <TableCell className="font-bold">{log.total_points_archived}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {log.notes || '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Task Dialog */}
      <Dialog open={createTaskDialog} onOpenChange={setCreateTaskDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>إنشاء مهمة جديدة</DialogTitle>
            <DialogDescription>
              أنشئ مهمة جديدة ستظهر في مجمع المهام للعضوين
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">عنوان المهمة *</Label>
              <Input
                id="title"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder="مثال: تصميم شعار جديد"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">وصف المهمة</Label>
              <Textarea
                id="description"
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                placeholder="وصف تفصيلي للمهمة..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="requirements">المتطلبات</Label>
              <Textarea
                id="requirements"
                value={newTask.requirements}
                onChange={(e) => setNewTask({ ...newTask, requirements: e.target.value })}
                placeholder="ما المهارات أو الأدوات المطلوبة؟"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">التخصص *</Label>
                <Select
                  value={newTask.category}
                  onValueChange={(v) => setNewTask({ ...newTask, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories?.map((family) => (
                      <SelectItem key={family.id} value={family.name_en.toLowerCase().replace(/\s+/g, '_')}>
                        {family.name_ar}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="hours">عدد الساعات *</Label>
                <Input
                  id="hours"
                  type="number"
                  min="1"
                  value={newTask.estimated_hours}
                  onChange={(e) => setNewTask({ ...newTask, estimated_hours: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline">الموعد النهائي (اختياري)</Label>
              <Input
                id="deadline"
                type="date"
                value={newTask.deadline}
                onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
              />
            </div>
            <div className="bg-muted p-3 rounded-lg">
              <p className="text-sm text-muted-foreground">
                النقاط المتوقعة: <strong className="text-primary">{Math.round(newTask.estimated_hours * Number(hourlyRate))}</strong> نقطة
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateTaskDialog(false)}>
              إلغاء
            </Button>
            <Button onClick={handleCreateTask} disabled={createTask.isPending}>
              {createTask.isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              إنشاء المهمة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Task Dialog with Rating */}
      <Dialog open={!!approveTaskDialog} onOpenChange={() => { setApproveTaskDialog(null); setTaskLeadRating(3); setRatingNotes(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>اعتماد المهمة وتقييم الأداء</DialogTitle>
            <DialogDescription>
              قيّم أداء العضو في هذه المهمة (التقييم لن يظهر للعضو)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {currentTask && (
              <div className="bg-muted p-3 rounded-lg">
                <p className="font-medium">{currentTask.title}</p>
                <p className="text-sm text-muted-foreground">{currentTask.estimated_hours} ساعة = {Math.round(Number(currentTask.estimated_hours) * Number(hourlyRate))} نقطة</p>
              </div>
            )}
            <div className="space-y-2">
              <Label>تقييم الأداء (1-5)</Label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Button
                    key={rating}
                    type="button"
                    variant={leadRating >= rating ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setTaskLeadRating(rating)}
                    className="p-2"
                  >
                    <Star className={`h-5 w-5 ${leadRating >= rating ? 'fill-current' : ''}`} />
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ratingNotes">ملاحظات التقييم (اختياري)</Label>
              <Textarea
                id="ratingNotes"
                value={ratingNotes}
                onChange={(e) => setRatingNotes(e.target.value)}
                placeholder="ملاحظات حول جودة العمل..."
              />
              <p className="text-xs text-muted-foreground">
                هذه الملاحظات للإدارة فقط ولن تظهر للعضو
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setApproveTaskDialog(null); setTaskLeadRating(3); setRatingNotes(''); }}>
              إلغاء
            </Button>
            <Button onClick={handleApproveTask} disabled={approveTask.isPending}>
              {approveTask.isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              اعتماد ومنح النقاط
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rejection Dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={() => setRejectDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>سبب الرفض</DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="أدخل سبب الرفض..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectDialog(null)}>
              إلغاء
            </Button>
            <Button variant="destructive" onClick={handleReject}>
              تأكيد الرفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Points Dialog */}
      <Dialog open={resetDialog} onOpenChange={setResetDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              إعادة تعيين النقاط الشهرية
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4">
              <p className="font-medium text-destructive">تحذير: هذا الإجراء لا يمكن التراجع عنه!</p>
              <p className="text-sm text-muted-foreground mt-1">
                سيتم حذف جميع سجلات النقاط الحالية ({transactions?.length || 0} عملية، {totalActivePoints} نقطة).
              </p>
            </div>
            <div className="space-y-2">
              <Label>ملاحظات (اختياري)</Label>
              <Textarea
                placeholder="مثال: إعادة تعيين نهاية شهر يناير 2026"
                value={resetNotes}
                onChange={(e) => setResetNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResetDialog(false)}>
              إلغاء
            </Button>
            <Button
              variant="destructive"
              onClick={handleResetPoints}
              disabled={resetPoints.isPending}
            >
              {resetPoints.isPending && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              تأكيد إعادة التعيين
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
