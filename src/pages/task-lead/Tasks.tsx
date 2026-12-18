import { useState } from 'react';
import { TaskLeadLayout } from '@/components/layout/TaskLeadLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useTasks, useCategories, useCreateTask, useApproveTask, useRejectTask, useUpdateTask, useDeleteTask, useCancelTask } from '@/hooks/useGamification';
import { useCostSettings } from '@/hooks/useCosts';
import { useMembersInfo } from '@/hooks/useTaskUserInfo';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Star, ExternalLink, Check, X, User, Mail, Pencil, Trash2, Ban } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const toSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '_');

export default function TaskLeadTasks() {
  const { user } = useAuth();
  const { data: allTasks, isLoading } = useTasks();
  const { data: categories } = useCategories();
  const { data: costSettings } = useCostSettings();
  const createTask = useCreateTask();
  const approveTask = useApproveTask();
  const rejectTask = useRejectTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const cancelTask = useCancelTask();
  const { toast } = useToast();

  // Filter tasks to show only those created by this task_lead (assigned_by)
  const tasks = allTasks?.filter(t => t.assigned_by === user?.id) || [];

  // Get all member IDs from tasks to fetch their info
  const memberIds = tasks.map(t => t.member_id).filter(Boolean) as string[];
  const { data: membersInfo } = useMembersInfo(memberIds);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    requirements: '',
    challenges: '',
    category: '',
    estimated_hours: 1,
    start_date: '',
    deadline: '',
  });

  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [rating, setRating] = useState(0);
  const [ratingNotes, setRatingNotes] = useState('');
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isApproveOpen, setIsApproveOpen] = useState(false);

  // Edit task state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editTask, setEditTask] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    requirements: '',
    challenges: '',
    category: '',
    estimated_hours: 1,
    start_date: '',
    deadline: '',
  });

  // Delete/Cancel confirmation
  const [deleteDialog, setDeleteDialog] = useState<any>(null);
  const [cancelDialog, setCancelDialog] = useState<any>(null);

  const handleCreateTask = () => {
    if (!newTask.title || !newTask.category) {
      toast({ variant: 'destructive', title: 'تنبيه', description: 'يرجى تعبئة الحقول الإلزامية' });
      return;
    }

    if (!user?.id) {
      toast({ variant: 'destructive', title: 'خطأ', description: 'يرجى تسجيل الدخول مرة أخرى' });
      return;
    }

    console.log('Creating task with data:', {
      title: newTask.title,
      description: newTask.description,
      requirements: newTask.requirements,
      category: newTask.category,
      estimated_hours: newTask.estimated_hours,
      start_date: newTask.start_date || null,
      deadline: newTask.deadline || null,
      assigned_by: user.id,
    });

    createTask.mutate({
      title: newTask.title,
      description: newTask.description,
      requirements: newTask.requirements,
      challenges: newTask.challenges || undefined,
      category: newTask.category,
      estimated_hours: newTask.estimated_hours,
      start_date: newTask.start_date || undefined,
      deadline: newTask.deadline || null,
      assigned_by: user.id,
    }, {
      onSuccess: () => {
        toast({ title: 'تم إنشاء المهمة', description: 'تمت إضافة المهمة بنجاح' });
        setIsCreateOpen(false);
        setNewTask({ title: '', description: '', requirements: '', challenges: '', category: '', estimated_hours: 1, start_date: '', deadline: '' });
      },
      onError: (error: Error) => {
        console.error('Task creation error:', error);
        toast({
          variant: 'destructive',
          title: 'فشل إنشاء المهمة',
          description: error.message || 'حدث خطأ أثناء إنشاء المهمة'
        });
      }
    });
  };

  const handleApprove = () => {
    if (!selectedTask || !user) return;

    if (rating === 0) {
      toast({ variant: 'destructive', title: 'تنبيه', description: 'الرجاء اختيار تقييم' });
      return;
    }

    const hourlyRate = costSettings?.find(s => s.setting_key === 'points_per_hour')?.setting_value || 10;

    approveTask.mutate({
      taskId: selectedTask.id,
      approved_by: user.id,
      points_per_hour: hourlyRate,
      task_lead_rating: rating,
      rating_notes: ratingNotes || undefined,
      lessons_learned: lessonsLearned || undefined,
    }, {
      onSuccess: () => {
        toast({
          title: 'تم الاعتماد',
          description: 'تم اعتماد المهمة وتحديث النقاط'
        });
        setIsApproveOpen(false);
        setSelectedTask(null);
        setRating(0);
        setRatingNotes('');
        setLessonsLearned('');
      },
      onError: (error: Error) => {
        console.error('Task approval error:', error);
        toast({
          variant: 'destructive',
          title: 'فشل اعتماد المهمة',
          description: error.message || 'حدث خطأ أثناء اعتماد المهمة'
        });
      }
    });
  };

  const handleReject = () => {
    if (!selectedTask) return;

    rejectTask.mutate({
      taskId: selectedTask.id,
      rejection_reason: rejectionReason || 'لم يتم استيفاء المتطلبات',
    }, {
      onSuccess: () => {
        toast({
          title: 'تم الرفض',
          description: 'تم رفض المهمة'
        });
        setIsApproveOpen(false);
        setSelectedTask(null);
        setRating(0);
        setRatingNotes('');
        setLessonsLearned('');
        setRejectionReason('');
      }
    });
  };

  const handleOpenEdit = (task: any) => {
    setEditTask(task);
    setEditForm({
      title: task.title,
      description: task.description || '',
      requirements: task.requirements || '',
      challenges: task.challenges || '',
      category: task.category,
      estimated_hours: task.estimated_hours,
      start_date: task.start_date || '',
      deadline: task.deadline || '',
    });
    setIsEditOpen(true);
  };

  const handleUpdateTask = () => {
    if (!editTask || !editForm.title || !editForm.category) {
      toast({ variant: 'destructive', title: 'تنبيه', description: 'يرجى تعبئة الحقول الإلزامية' });
      return;
    }

    updateTask.mutate({
      id: editTask.id,
      title: editForm.title,
      description: editForm.description,
      requirements: editForm.requirements,
      challenges: editForm.challenges || null,
      category: editForm.category,
      estimated_hours: editForm.estimated_hours,
      start_date: editForm.start_date || null,
      deadline: editForm.deadline || null,
    }, {
      onSuccess: () => {
        toast({ title: 'تم التحديث', description: 'تم تحديث المهمة بنجاح' });
        setIsEditOpen(false);
        setEditTask(null);
      },
      onError: (error: Error) => {
        toast({ variant: 'destructive', title: 'فشل التحديث', description: error.message });
      }
    });
  };

  const handleDeleteTask = () => {
    if (!deleteDialog) return;

    deleteTask.mutate(deleteDialog.id, {
      onSuccess: () => {
        toast({ title: 'تم الحذف', description: 'تم حذف المهمة بنجاح' });
        setDeleteDialog(null);
      },
      onError: (error: Error) => {
        toast({ variant: 'destructive', title: 'فشل الحذف', description: error.message });
      }
    });
  };

  const handleCancelTask = () => {
    if (!cancelDialog) return;

    cancelTask.mutate(cancelDialog.id, {
      onSuccess: () => {
        toast({ title: 'تم الإلغاء', description: 'تم إلغاء المهمة وإعادتها للمهام المتاحة' });
        setCancelDialog(null);
      },
      onError: (error: Error) => {
        toast({ variant: 'destructive', title: 'فشل الإلغاء', description: error.message });
      }
    });
  };

  const submittedTasks = tasks?.filter(t => t.status === 'submitted') || [];
  const availableTasks = tasks?.filter(t => t.status === 'available') || [];
  const inProgressTasks = tasks?.filter(t => t.status === 'claimed' || t.status === 'in_progress') || [];

  const getCategoryName = (slug: string) => categories?.find(j => toSlug(j.name_en) === slug)?.name_ar || slug;

  return (
    <TaskLeadLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">إدارة المهام</h1>
            <p className="text-muted-foreground">إنشاء ومتابعة مهامك</p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="ml-2 h-4 w-4" />
                إضافة مهمة
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>إنشاء مهمة جديدة</DialogTitle>
                <DialogDescription>حدد تفاصيل المهمة المطلوبة</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>عنوان المهمة *</Label>
                  <Input
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    placeholder="مثال: إعداد تقرير شهري"
                  />
                </div>
                <div>
                  <Label>الوصف</Label>
                  <Textarea
                    value={newTask.description}
                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                    placeholder="أدخل تفاصيل مختصرة..."
                  />
                </div>
                <div>
                  <Label>المتطلبات</Label>
                  <Textarea
                    value={newTask.requirements}
                    onChange={(e) => setNewTask({ ...newTask, requirements: e.target.value })}
                    placeholder="المهارات أو المستندات المطلوبة..."
                  />
                </div>
                <div>
                  <Label>التحديات والمخاطر المتوقعة</Label>
                  <Textarea
                    value={newTask.challenges}
                    onChange={(e) => setNewTask({ ...newTask, challenges: e.target.value })}
                    placeholder="أي تحديات أو مخاطر متوقعة لهذه المهمة..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>مجال الاهتمام *</Label>
                    <Select
                      value={newTask.category}
                      onValueChange={(val) => setNewTask({ ...newTask, category: val })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر العائلة" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories?.map((jf) => {
                          const slug = toSlug(jf.name_en);
                          return (
                            <SelectItem key={jf.id} value={slug}>{jf.name_ar}</SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>الساعات (تقديري)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={newTask.estimated_hours}
                      onChange={(e) => setNewTask({ ...newTask, estimated_hours: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>تاريخ البداية (اختياري)</Label>
                    <Input
                      type="date"
                      value={newTask.start_date}
                      onChange={(e) => setNewTask({ ...newTask, start_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>تاريخ الانتهاء (اختياري)</Label>
                    <Input
                      type="date"
                      value={newTask.deadline}
                      onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateOpen(false)}>إلغاء</Button>
                <Button onClick={handleCreateTask} disabled={createTask.isPending}>
                  {createTask.isPending ? 'جاري الإنشاء...' : 'إنشاء المهمة'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="pending" dir="rtl">
          <TabsList>
            <TabsTrigger value="pending">
              المهام المرسلة
              {submittedTasks.length > 0 && (
                <Badge variant="destructive" className="mr-2">{submittedTasks.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="available">متاحة ({availableTasks.length})</TabsTrigger>
            <TabsTrigger value="progress">قيد العمل ({inProgressTasks.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="mt-4">
            {submittedTasks.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  لا توجد مهام بانتظار الاعتماد
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {submittedTasks.map((task) => (
                  <Card key={task.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle>{task.title}</CardTitle>
                          <CardDescription>{getCategoryName(task.category)}</CardDescription>
                        </div>
                        <Badge variant="outline">{task.estimated_hours} ساعة</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground mb-4">{task.description}</p>

                      {/* Member Info */}
                      {task.member_id && membersInfo?.[task.member_id] && (
                        <div className="mb-4 p-3 bg-muted/50 rounded-lg border">
                          <p className="text-xs font-medium text-muted-foreground mb-2">العضو المنفذ:</p>
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-full bg-primary/10">
                              <User className="h-3.5 w-3.5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">
                                {membersInfo[task.member_id].name_ar || membersInfo[task.member_id].name_en || 'العضو'}
                              </p>
                              <a
                                href={`mailto:${membersInfo[task.member_id].email}`}
                                className="text-xs text-primary hover:underline flex items-center gap-1"
                              >
                                <Mail className="h-3 w-3" />
                                {membersInfo[task.member_id].email}
                              </a>
                            </div>
                          </div>
                        </div>
                      )}

                      {task.support_document_url && (
                        <a
                          href={task.support_document_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-sm text-primary hover:underline mb-4"
                        >
                          <ExternalLink className="h-4 w-4" />
                          عرض المستند الداعم
                        </a>
                      )}
                      <div className="flex gap-2">
                        <Button
                          onClick={() => {
                            setSelectedTask(task);
                            setIsApproveOpen(true);
                          }}
                          className="flex-1"
                        >
                          <Check className="ml-2 h-4 w-4" />
                          اعتماد
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="available" className="mt-4">
            <div className="grid gap-4">
              {availableTasks.map((task) => (
                <Card key={task.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{task.title}</CardTitle>
                        <CardDescription>{getCategoryName(task.category)}</CardDescription>
                      </div>
                      <Badge variant="secondary">{task.estimated_hours} ساعة</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">{task.description}</p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(task)}
                      >
                        <Pencil className="ml-2 h-4 w-4" />
                        تعديل
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive border-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteDialog(task)}
                      >
                        <Trash2 className="ml-2 h-4 w-4" />
                        حذف
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {availableTasks.length === 0 && (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    لا توجد مهام متاحة
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="progress" className="mt-4">
            <div className="grid gap-4">
              {inProgressTasks.map((task) => (
                <Card key={task.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{task.title}</CardTitle>
                        <CardDescription>{getCategoryName(task.category)}</CardDescription>
                      </div>
                      <Badge variant={task.status === 'in_progress' ? 'default' : 'secondary'}>
                        {task.status === 'in_progress' ? 'قيد التنفيذ' : 'محجوز'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {/* Member Info */}
                    {task.member_id && membersInfo?.[task.member_id] && (
                      <div className="p-3 bg-muted/50 rounded-lg border mb-4">
                        <p className="text-xs font-medium text-muted-foreground mb-2">العضو المنفذ:</p>
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-full bg-primary/10">
                            <User className="h-3.5 w-3.5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">
                              {membersInfo[task.member_id].name_ar || membersInfo[task.member_id].name_en || 'العضو'}
                            </p>
                            <a
                              href={`mailto:${membersInfo[task.member_id].email}`}
                              className="text-xs text-primary hover:underline flex items-center gap-1"
                            >
                              <Mail className="h-3 w-3" />
                              {membersInfo[task.member_id].email}
                            </a>
                          </div>
                        </div>
                      </div>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-destructive hover:bg-destructive/10"
                      onClick={() => setCancelDialog(task)}
                    >
                      <Ban className="ml-2 h-4 w-4" />
                      إلغاء المهمة
                    </Button>
                  </CardContent>
                </Card>
              ))}
              {inProgressTasks.length === 0 && (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    لا توجد مهام قيد العمل
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Approve Dialog */}
        <Dialog open={isApproveOpen} onOpenChange={setIsApproveOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تقييم المهمة</DialogTitle>
              <DialogDescription>{selectedTask?.title}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>التقييم (إلزامي)</Label>
                <div className="flex gap-2 mt-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="focus:outline-none"
                    >
                      <Star
                        className={`h-8 w-8 transition-colors ${
                          star <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted hover:text-yellow-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>ملاحظات (تظهر للعضو)</Label>
                <Textarea
                  value={ratingNotes}
                  onChange={(e) => setRatingNotes(e.target.value)}
                  placeholder="تعليقات حول جودة العمل..."
                />
              </div>
              <div>
                <Label>الدروس المستفادة</Label>
                <Textarea
                  value={lessonsLearned}
                  onChange={(e) => setLessonsLearned(e.target.value)}
                  placeholder="ما الدروس المستفادة من هذه المهمة..."
                />
              </div>
            </div>
            <div>
              <Label>سبب الرفض (في حال الرفض)</Label>
              <Input
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="أدخل السبب..."
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={rejectTask.isPending}
              >
                <X className="ml-2 h-4 w-4" />
                رفض
              </Button>
              <Button
                onClick={handleApprove}
                disabled={approveTask.isPending || rating === 0}
              >
                <Check className="ml-2 h-4 w-4" />
                اعتماد مع تقييم
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Task Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>تعديل المهمة</DialogTitle>
              <DialogDescription>تحديث تفاصيل المهمة</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>عنوان المهمة *</Label>
                <Input
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  placeholder="مثال: إعداد تقرير شهري"
                />
              </div>
              <div>
                <Label>الوصف</Label>
                <Textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="أدخل تفاصيل مختصرة..."
                />
              </div>
              <div>
                <Label>المتطلبات</Label>
                <Textarea
                  value={editForm.requirements}
                  onChange={(e) => setEditForm({ ...editForm, requirements: e.target.value })}
                  placeholder="المهارات أو المستندات المطلوبة..."
               />
              </div>
              <div>
                <Label>التحديات والمخاطر المتوقعة</Label>
                <Textarea
                  value={editForm.challenges}
                  onChange={(e) => setEditForm({ ...editForm, challenges: e.target.value })}
                  placeholder="أي تحديات أو مخاطر متوقعة..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>مجال الاهتمام *</Label>
                  <Select
                    value={editForm.category}
                    onValueChange={(val) => setEditForm({ ...editForm, category: val })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="اختر العائلة" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories?.map((jf) => {
                        const slug = toSlug(jf.name_en);
                        return (
                          <SelectItem key={jf.id} value={slug}>{jf.name_ar}</SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>الساعات (تقديري)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editForm.estimated_hours}
                    onChange={(e) => setEditForm({ ...editForm, estimated_hours: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>تاريخ البداية (اختياري)</Label>
                  <Input
                    type="date"
                    value={editForm.start_date}
                    onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label>تاريخ الانتهاء (اختياري)</Label>
                  <Input
                    type="date"
                    value={editForm.deadline}
                    onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditOpen(false)}>إلغاء</Button>
              <Button onClick={handleUpdateTask} disabled={updateTask.isPending}>
                {updateTask.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Task Confirmation */}
        <AlertDialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>هل تريد حذف هذه المهمة؟</AlertDialogTitle>
              <AlertDialogDescription>
                سيتم حذف المهمة "{deleteDialog?.title}" نهائياً ولا يمكن استرجاعها.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteTask}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteTask.isPending ? 'جاري الحذف...' : 'نعم، احذف المهمة'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Cancel Task Confirmation */}
        <AlertDialog open={!!cancelDialog} onOpenChange={() => setCancelDialog(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>هل تريد إلغاء هذه المهمة؟</AlertDialogTitle>
              <AlertDialogDescription>
                سيتم إلغاء تخصيص المهمة "{cancelDialog?.title}" للعضو وستعود لمجمع المهام المتاحة.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>لا، تراجع</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleCancelTask}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {cancelTask.isPending ? 'جاري الإلغاء...' : 'نعم، ألغِ المهمة'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TaskLeadLayout>
  );
}
