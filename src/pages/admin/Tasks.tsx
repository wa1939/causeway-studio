import { useState } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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
import { Loader2, Clock, Star, Search, ClipboardList, User, Briefcase, Pencil, Trash2, UserPlus, Ban, Plus, Calendar, Mail, Bell } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useTasks, useCategories, useUpdateTask, useDeleteTask, useCancelTask, useAssignTaskLeadToTask, useCreateTask } from '@/hooks/useGamification';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

interface TaskLead {
  id: string;
  email: string;
}

const statusLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  available: { label: 'متاحة', variant: 'default' },
  claimed: { label: 'محجوزة', variant: 'secondary' },
  in_progress: { label: 'قيد التنفيذ', variant: 'secondary' },
  submitted: { label: 'مُسلَّمة', variant: 'outline' },
  approved: { label: 'معتمدة', variant: 'default' },
  rejected: { label: 'مرفوضة', variant: 'destructive' },
  pending: { label: 'قيد الانتظار', variant: 'outline' },
};

const toSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '_');

export default function TasksPage() {
  const { toast } = useToast();
  const { isAdmin, isCoordinator } = useAuth();

  // Account TaskLeads can only view - no edit permissions
  const isReadOnly = isCoordinator && !isAdmin;

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // State for dialogs
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<any>(null);
  const [cancelDialog, setCancelDialog] = useState<any>(null);
  const [assignTaskLeadDialog, setAssignTaskLeadDialog] = useState<any>(null);
  const [selectedTaskLead, setSelectedTaskLead] = useState<string>('');

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    requirements: '',
    category: '',
    estimated_hours: 1,
    start_date: '',
    deadline: '',
  });

  const [editTask, setEditTask] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    requirements: '',
    category: '',
    estimated_hours: 1,
    start_date: '',
    deadline: '',
  });

  // Fetch tasks
  const { data: tasks, isLoading: tasksLoading } = useTasks();
  const { data: categories } = useCategories();

  // Mutations
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const cancelTask = useCancelTask();
  const assignTaskLead = useAssignTaskLeadToTask();

  // Fetch notification log
  const { data: notificationLogs, isLoading: logsLoading } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notification_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  // Fetch task_leads only (role = 'task_lead')
  const { data: task_leads } = useQuery({
    queryKey: ['task_leads-list'],
    queryFn: async () => {
      // Get user_ids with task_lead role only
      const { data: taskLeadRoles, error } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'task_lead');

      if (error) throw error;

      const taskLeadUserIds = new Set(taskLeadRoles.map(r => r.user_id));
      if (taskLeadUserIds.size === 0) return [];

      // Get all users with emails from edge function
      const { data: usersData, error: usersError } = await supabase.functions.invoke('get-users-with-emails', {
        body: {},
      });

      if (usersError) throw usersError;

      // Filter to only task_leads
      const allUsers = usersData?.users || [];
      const filteredTaskLeads = allUsers
        .filter((u: any) => taskLeadUserIds.has(u.user_id))
        .map((u: any) => ({
          id: u.user_id,
          email: u.name_ar || u.name_en || u.email,
        }));

      return filteredTaskLeads as TaskLead[];
    },
  });

  // Filter tasks
  const filteredTasks = tasks?.filter(task => {
    const matchesCategory = categoryFilter === 'all' || task.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesSearch = !searchQuery ||
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description?.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesCategory && matchesStatus && matchesSearch;
  }) || [];

  // Get unique statuses from tasks
  const uniqueStatuses = [...new Set(tasks?.map(t => t.status) || [])];

  const getCategoryName = (slug: string) => {
    const family = categories?.find(jf => toSlug(jf.name_en) === slug || jf.name_en?.toLowerCase() === slug);
    return family?.name_ar || slug;
  };

  const getTaskLeadDisplay = (taskLeadId: string | null) => {
    if (!taskLeadId) return { name: null, loading: false };
    if (!task_leads) return { name: null, loading: true };
    const task_lead = task_leads.find(m => m.id === taskLeadId);
    return { name: task_lead?.email || null, loading: false };
  };

  // Calculate expected points based on hours (10 points per hour is a common rule)
  const calculateExpectedPoints = (hours: number) => {
    return Math.round(hours * 10);
  };

  const handleCreateTask = () => {
    if (!newTask.title || !newTask.category) {
      toast({ variant: 'destructive', title: 'تنبيه', description: 'يرجى تعبئة الحقول الإلزامية' });
      return;
    }

    createTask.mutate({
      title: newTask.title,
      description: newTask.description,
      requirements: newTask.requirements,
      category: newTask.category,
      estimated_hours: newTask.estimated_hours,
      start_date: newTask.start_date || undefined,
      deadline: newTask.deadline || undefined,
    }, {
      onSuccess: () => {
        toast({ title: 'تم إنشاء المهمة', description: 'تمت إضافة المهمة بنجاح' });
        setIsCreateOpen(false);
        setNewTask({ title: '', description: '', requirements: '', category: '', estimated_hours: 1, start_date: '', deadline: '' });
      },
      onError: (error: Error) => {
        toast({ variant: 'destructive', title: 'فشل الإنشاء', description: error.message });
      }
    });
  };

  const handleOpenEdit = (task: any) => {
    setEditTask(task);
    setEditForm({
      title: task.title,
      description: task.description || '',
      requirements: task.requirements || '',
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

  const handleAssignTaskLead = () => {
    if (!assignTaskLeadDialog) return;

    assignTaskLead.mutate({
      taskId: assignTaskLeadDialog.id,
      taskLeadId: selectedTaskLead || null,
    }, {
      onSuccess: () => {
        toast({ title: 'تم التعيين', description: selectedTaskLead ? 'تم تعيين مسؤول المهام للمهمة' : 'تم إزالة مسؤول المهام من المهمة' });
        setAssignTaskLeadDialog(null);
        setSelectedTaskLead('');
      },
      onError: (error: Error) => {
        toast({ variant: 'destructive', title: 'فشل التعيين', description: error.message });
      }
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <ClipboardList className="h-7 w-7 text-primary" />
              المهام
            </h1>
            <p className="text-muted-foreground mt-1">
              {isReadOnly ? 'عرض جميع المهام' : 'إدارة جميع المهام وتعيين مسؤولي المهام'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="w-fit">
              {filteredTasks.length} مهمة
            </Badge>
            {!isReadOnly && (
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="ml-2 h-4 w-4" />
                إضافة مهمة
              </Button>
            )}
          </div>
        </div>

        <Tabs defaultValue="tasks" className="space-y-4">
          <TabsList>
            <TabsTrigger value="tasks" className="flex items-center gap-1">
              <ClipboardList className="h-4 w-4" />
              المهام
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-1">
              <Bell className="h-4 w-4" />
              سجل الإشعارات
              {notificationLogs && notificationLogs.length > 0 && (
                <Badge variant="secondary" className="mr-1 h-5 px-1.5 text-xs">{notificationLogs.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tasks" className="space-y-4">
        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="البحث في المهام..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10"
                />
              </div>

              {/* task category Filter */}
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="مجال الاهتمام" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع مجالات الاهتمام</SelectItem>
              {categories?.map((jf) => (
                <SelectItem key={jf.id} value={toSlug(jf.name_en) || jf.id}>
                  {jf.name_ar}
                </SelectItem>
              ))}
                </SelectContent>
              </Select>

              {/* Status Filter */}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="حالة المهمة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع الحالات</SelectItem>
                  {uniqueStatuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {statusLabels[status]?.label || status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Tasks Grid */}
        {tasksLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredTasks.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">لا توجد مهام مطابقة للبحث</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTasks.map((task) => (
              <Card key={task.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg leading-tight">{task.title}</CardTitle>
                    <Badge variant={statusLabels[task.status]?.variant || 'outline'}>
                      {statusLabels[task.status]?.label || task.status}
                    </Badge>
                  </div>
                  <Badge variant="secondary" className="w-fit mt-2">
                    <Briefcase className="h-3 w-3 ml-1" />
                    {getCategoryName(task.category)}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  {task.description && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {task.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-4 text-sm">
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>{task.estimated_hours} ساعة</span>
                    </div>
                    <div className="flex items-center gap-1 text-amber-600">
                      <Star className="h-4 w-4" />
                      <span>{task.points_awarded || calculateExpectedPoints(task.estimated_hours)} نقطة</span>
                    </div>
                    {task.start_date && (
                      <div className="flex items-center gap-1 text-emerald-600">
                        <Calendar className="h-4 w-4" />
                        <span>البداية: {new Date(task.start_date).toLocaleDateString('ar-SA')}</span>
                      </div>
                    )}
                    {task.deadline && (
                      <div className="flex items-center gap-1 text-orange-600">
                        <Calendar className="h-4 w-4" />
                        <span>الانتهاء: {new Date(task.deadline).toLocaleDateString('ar-SA')}</span>
                      </div>
                    )}
                  </div>

                  {/* TaskLead Info */}
                  <div className="pt-2 border-t">
                    <p className="text-xs text-muted-foreground font-medium mb-1">مسؤول المهام المسؤول:</p>
                    {(() => {
                      const taskLeadInfo = getTaskLeadDisplay(task.assigned_by);
                      if (!task.assigned_by) {
                        return <p className="text-sm text-muted-foreground">لم يتم التعيين بعد</p>;
                      }
                      if (taskLeadInfo.loading) {
                        return <p className="text-sm text-muted-foreground">جاري التحميل...</p>;
                      }
                      return <p className="text-sm font-medium">{taskLeadInfo.name || 'غير محدد'}</p>;
                    })()}
                  </div>

                  {task.member_id && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground pt-2 border-t">
                      <User className="h-3 w-3" />
                      <span>محجوزة من قبل عضو</span>
                    </div>
                  )}

                  {/* Action Buttons - Hidden for Account TaskLeads (read-only mode) */}
                  {!isReadOnly && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAssignTaskLeadDialog(task);
                          setSelectedTaskLead(task.assigned_by || '');
                        }}
                      >
                        <UserPlus className="h-3 w-3 ml-1" />
                        تعيين مسؤول
                      </Button>

                      {task.status === 'available' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(task)}
                          >
                            <Pencil className="h-3 w-3 ml-1" />
                            تعديل
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive border-destructive hover:bg-destructive/10"
                            onClick={() => setDeleteDialog(task)}
                          >
                            <Trash2 className="h-3 w-3 ml-1" />
                            حذف
                          </Button>
                        </>
                      )}

                      {(task.status === 'claimed' || task.status === 'in_progress') && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-orange-600 border-orange-600 hover:bg-orange-50"
                          onClick={() => setCancelDialog(task)}
                        >
                          <Ban className="h-3 w-3 ml-1" />
                          إلغاء
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create Task Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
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

        {/* Edit Task Dialog */}
        <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>تعديل المهمة</DialogTitle>
              <DialogDescription>قم بتحديث تفاصيل المهمة</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>عنوان المهمة *</Label>
                <Input
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                />
              </div>
              <div>
                <Label>الوصف</Label>
                <Textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                />
              </div>
              <div>
                <Label>المتطلبات</Label>
                <Textarea
                  value={editForm.requirements}
                  onChange={(e) => setEditForm({ ...editForm, requirements: e.target.value })}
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
                      <SelectValue />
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
                  <Label>تاريخ البداية</Label>
                  <Input
                    type="date"
                    value={editForm.start_date}
                    onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label>تاريخ الانتهاء</Label>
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
                {updateTask.isPending ? 'جاري التحديث...' : 'حفظ التغييرات'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Assign TaskLead Dialog */}
        <Dialog open={!!assignTaskLeadDialog} onOpenChange={(open) => !open && setAssignTaskLeadDialog(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>تعيين مسؤول للمهمة</DialogTitle>
              <DialogDescription>
                اختر مسؤول المهام المسؤول عن متابعة هذه المهمة
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>المهمة</Label>
                <p className="text-sm font-medium mt-1">{assignTaskLeadDialog?.title}</p>
              </div>
              <div>
                <Label>مسؤول المهام</Label>
                <Select value={selectedTaskLead || 'none'} onValueChange={(val) => setSelectedTaskLead(val === 'none' ? '' : val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="اختر مسؤول المهام" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون مدير</SelectItem>
                    {task_leads?.map((task_lead) => (
                      <SelectItem key={task_lead.id} value={task_lead.id}>
                        {task_lead.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignTaskLeadDialog(null)}>إلغاء</Button>
              <Button onClick={handleAssignTaskLead} disabled={assignTaskLead.isPending}>
                {assignTaskLead.isPending ? 'جاري التعيين...' : 'تعيين'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteDialog} onOpenChange={(open) => !open && setDeleteDialog(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
              <AlertDialogDescription>
                هل أنت متأكد من حذف المهمة "{deleteDialog?.title}"؟
                <br />
                لا يمكن التراجع عن هذا الإجراء.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteTask}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Cancel Task Confirmation Dialog */}
        <AlertDialog open={!!cancelDialog} onOpenChange={(open) => !open && setCancelDialog(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>تأكيد إلغاء المهمة</AlertDialogTitle>
              <AlertDialogDescription>
                هل أنت متأكد من إلغاء المهمة "{cancelDialog?.title}"؟
                <br />
                سيتم إزالة العضو وإعادة المهمة للمهام المتاحة.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel>تراجع</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleCancelTask}
                className="bg-orange-600 text-white hover:bg-orange-700"
              >
                إلغاء المهمة
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

          </TabsContent>

          {/* Notification Log Tab */}
          <TabsContent value="notifications" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-primary" />
                  سجل الإشعارات المرسلة
                </CardTitle>
              </CardHeader>
              <CardContent>
                {logsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : !notificationLogs || notificationLogs.length === 0 ? (
                  <div className="text-center py-12">
                    <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">لا توجد إشعارات مرسلة بعد</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-right">التاريخ</TableHead>
                          <TableHead className="text-right">المهمة</TableHead>
                          <TableHead className="text-right">الحدث</TableHead>
                          <TableHead className="text-right">المستلم</TableHead>
                          <TableHead className="text-right">البريد</TableHead>
                          <TableHead className="text-right">الحالة</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {notificationLogs.map((log: any) => {
                          const eventLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
                            claimed: { label: 'استلام', variant: 'secondary' },
                            in_progress: { label: 'بدء العمل', variant: 'secondary' },
                            submitted: { label: 'تسليم', variant: 'outline' },
                            approved: { label: 'اعتماد', variant: 'default' },
                            rejected: { label: 'رفض', variant: 'destructive' },
                          };
                          const ev = eventLabels[log.event] || { label: log.event, variant: 'outline' as const };
                          return (
                            <TableRow key={log.id}>
                              <TableCell className="text-sm whitespace-nowrap">
                                {new Date(log.created_at).toLocaleDateString('ar-SA')}
                                {' '}
                                <span className="text-muted-foreground">
                                  {new Date(log.created_at).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </TableCell>
                              <TableCell className="font-medium max-w-[200px] truncate">{log.task_title}</TableCell>
                              <TableCell>
                                <Badge variant={ev.variant}>{ev.label}</Badge>
                              </TableCell>
                              <TableCell>{log.recipient_name || '-'}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{log.recipient_email}</TableCell>
                              <TableCell>
                                <Badge variant={log.status === 'sent' ? 'default' : 'destructive'}>
                                  {log.status === 'sent' ? 'تم الإرسال' : 'فشل'}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
