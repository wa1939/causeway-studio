import { useMemo, useState } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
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
  DialogFooter,
} from '@/components/ui/dialog';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  useUsersWithRoles,
  useTaskLeadInvitations,
  useCreateTaskLeadInvitation,
  useDeleteTaskLeadInvitation,
  useRemoveUserRole,
  useAddUserRole,
} from '@/hooks/useUserManagement';
import { useMembers, useCreateInvitation, useUpdateMember, useAddAdminNote } from '@/hooks/useMembers';
import { useSendMemberInvites, useSendTaskLeadInvites } from '@/hooks/useInviteEmail';
import { useCoordinatorUsers } from '@/hooks/useCoordinators';
import { AssignCoordinatorDialog } from '@/components/admin/AssignCoordinatorDialog';
import { AddMemberDialog } from '@/components/admin/AddMemberDialog';
import { ImportMembersDialog } from '@/components/admin/ImportMembersDialog';
import { STATUS_LABELS } from '@/types/auth';
import { Textarea } from '@/components/ui/textarea';
import { TRACK_OPTIONS } from '@/types/auth';
import { exportMembersToExcel } from '@/lib/excel';
import { useAuditLog } from '@/hooks/useAuditLog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  Clock,
  CheckCircle,
  XCircle,
  Trash2,
  Copy,
  Send,
  Loader2,
  User,
  ShieldCheck,
  Eye,
  Filter,
  Briefcase,
  UserCog,
  MoreHorizontal,
  Plus,
  Download,
  Upload,
  Search,
  Link as LinkIcon,
  Check,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Link } from 'react-router-dom';

const ITEMS_PER_PAGE = 15;

export default function UserManagementPage() {
  // Data hooks
  const { data: users, isLoading: usersLoading } = useUsersWithRoles();
  const { data: invitations, isLoading: invitationsLoading } = useTaskLeadInvitations();
  const { data: members, isLoading: membersLoading } = useMembers();
  const { data: coordinatorUsers } = useCoordinatorUsers();

  // Mutation hooks
  const createTaskLeadInvitation = useCreateTaskLeadInvitation();
  const deleteTaskLeadInvitation = useDeleteTaskLeadInvitation();
  const removeRole = useRemoveUserRole();
  const addRole = useAddUserRole();
  const sendTaskLeadInvites = useSendTaskLeadInvites();
  const createMemberInvitation = useCreateInvitation();
  const sendMemberInvites = useSendMemberInvites();
  const updateMember = useUpdateMember();
  const addAdminNote = useAddAdminNote();
  const { isAdmin, user } = useAuth();
  const { logAction } = useAuditLog();

  // Dialog states
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ email: '', name: '', intended_role: 'task_lead' as 'task_lead' | 'coordinator' });
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'invitation' | 'role'; id: string; name: string; role?: string } | null>(null);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [importMembersOpen, setImportMembersOpen] = useState(false);

  // Users tab filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');

  // Invites tab filters
  const [inviteStatusFilter, setInviteStatusFilter] = useState<string>('all');

  // Members tab state
  const [memberSearch, setMemberSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [coordinatorFilter, setCoordinatorFilter] = useState<string>('all');
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [memberPage, setMemberPage] = useState(1);

  // Completion dialog
  const [completionMember, setCompletionMember] = useState<{ id: string; name: string } | null>(null);
  const [completionTrack, setCompletionTrack] = useState('');
  const [completionCustomTrack, setCompletionCustomTrack] = useState('');
  const [completionNote, setCompletionNote] = useState('');
  const [isPlacing, setIsPlacing] = useState(false);

  // Account admin assignment
  const [assignAdminMember, setAssignAdminMember] = useState<{
    id: string;
    name: string;
    currentAdminIds?: string[];
    currentPrimary?: string | null;
  } | null>(null);

  // ============= HANDLERS =============

  // TaskLead invitation handlers
  const handleSendTaskLeadEmailInvite = async (invitationId: string) => {
    await sendTaskLeadInvites.mutateAsync([invitationId]);
  };

  const handleSendAllPendingTaskLeadInvites = async () => {
    const pending = invitations?.filter(i => i.status === 'pending') || [];
    if (pending.length === 0) {
      toast.error('لا توجد دعوات معلقة');
      return;
    }
    await sendTaskLeadInvites.mutateAsync(pending.map(i => i.id));
  };

  const handleInviteTaskLead = async () => {
    if (!inviteForm.email) {
      toast.error('البريد الإلكتروني مطلوب');
      return;
    }
    try {
      await createTaskLeadInvitation.mutateAsync({
        email: inviteForm.email,
        name: inviteForm.name || null,
        intended_role: inviteForm.intended_role,
      });
      const roleLabel = inviteForm.intended_role === 'coordinator' ? 'مسؤول حساب' : 'مشرف';
      toast.success(`تم إنشاء دعوة ${roleLabel} بنجاح`);
      setIsInviteDialogOpen(false);
      setInviteForm({ email: '', name: '', intended_role: 'task_lead' });
    } catch (error: any) {
      toast.error(error.message || 'فشل إرسال الدعوة');
    }
  };

  const handleCopyTaskLeadInviteLink = (token: string) => {
    const link = `${window.location.origin}/register-task-lead?token=${token}`;
    navigator.clipboard.writeText(link);
    toast.success('تم نسخ رابط الدعوة');
  };

  const handleDeleteTaskLeadInvitation = async (id: string) => {
    try {
      await deleteTaskLeadInvitation.mutateAsync(id);
      toast.success('تم حذف الدعوة');
      setDeleteConfirm(null);
    } catch (error: any) {
      toast.error(error.message || 'فشل حذف الدعوة');
    }
  };

  // Role handlers
  const handleRemoveRole = async (userId: string, role: string) => {
    try {
      await removeRole.mutateAsync({ userId, role: role as any });
      toast.success('تم إزالة الصلاحية');
      setDeleteConfirm(null);
    } catch (error: any) {
      toast.error(error.message || 'فشل إزالة الصلاحية');
    }
  };

  const handleAddRole = async (userId: string, role: string) => {
    try {
      await addRole.mutateAsync({ userId, role: role as any });
      toast.success('تمت إضافة الصلاحية');
    } catch (error: any) {
      toast.error(error.message || 'فشل إضافة الصلاحية');
    }
  };

  // Member invitation handlers
  const getBaseUrl = () => window.location.origin;

  const handleCopyMemberInviteLink = async (memberId: string, existingToken?: string) => {
    let token = existingToken;
    if (!token) {
      try {
        const invitation = await createMemberInvitation.mutateAsync(memberId);
        token = invitation.token;
      } catch (error) {
        toast.error('فشل إنشاء رابط الدعوة');
        return;
      }
    }
    const inviteLink = `${getBaseUrl()}/register?token=${token}`;
    await navigator.clipboard.writeText(inviteLink);
    setCopiedId(memberId);
    toast.success('تم نسخ رابط الدعوة');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendMemberEmailInvite = async (memberId: string) => {
    await sendMemberInvites.mutateAsync([memberId]);
  };

  const handleBulkMemberEmailInvite = async () => {
    if (selectedMembers.size === 0) {
      toast.error('اختر أعضاء أولاً');
      return;
    }
    await sendMemberInvites.mutateAsync(Array.from(selectedMembers));
    setSelectedMembers(new Set());
  };

  const handleSendAllMemberInvites = async () => {
    const uninvitedIds = filteredMembers
      .filter(p => p.status === 'invited')
      .map(p => p.id);
    if (uninvitedIds.length === 0) {
      toast.error('لا يوجد أعضاء بحاجة لدعوة');
      return;
    }
    await sendMemberInvites.mutateAsync(uninvitedIds);
  };

  const toggleMemberSelect = (id: string) => {
    const newSelected = new Set(selectedMembers);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedMembers(newSelected);
  };

  const toggleSelectAllMembers = () => {
    const pageMembers = paginatedMembers;
    if (selectedMembers.size === pageMembers.length) {
      setSelectedMembers(new Set());
    } else {
      setSelectedMembers(new Set(pageMembers.map(p => p.id)));
    }
  };

  const handleExportMembers = () => {
    if (!filteredMembers.length) {
      toast.error('لا توجد بيانات للتصدير');
      return;
    }
    exportMembersToExcel(filteredMembers);
    toast.success('تم تصدير البيانات بنجاح');
  };

  // Completion handler
  const handleCompleteMember = async () => {
    if (!completionMember) return;
    setIsPlacing(true);
    try {
      const completionDate = new Date();

      // Determine final track value (use custom text if "other" is selected)
      const finalTrack = completionTrack === 'other' ? completionCustomTrack : completionTrack;
      const isWithdrawal = completionTrack === 'withdrawn';
      const trackLabel = completionTrack === 'other'
        ? completionCustomTrack
        : (TRACK_OPTIONS.find(t => t.value === completionTrack)?.label || completionTrack || 'غير محدد');

      await updateMember.mutateAsync({
        id: completionMember.id,
        status: isWithdrawal ? 'withdrawn' : 'completed',
        completion_track: finalTrack || null,
        completion_date: completionDate.toISOString().split('T')[0],
        completion_note: completionNote || null,
      } as any);

      // Status updated successfully - now do non-critical steps independently
      const member = members?.find(p => p.id === completionMember.id);
      const oldStatus = member?.status || 'unknown';
      const noteText = isWithdrawal
        ? `انسحاب${completionNote ? ` | ملاحظة: ${completionNote}` : ''}`
        : `أكمل البرنامج | المسار: ${trackLabel}${completionNote ? ` | ملاحظة: ${completionNote}` : ''}`;

      // Run admin note, audit log, and notification in parallel - none should block the others
      const notePromise = addAdminNote.mutateAsync({
        memberId: completionMember.id,
        note: noteText,
        createdBy: user?.id,
      }).catch(err => console.error('Admin note failed:', err));

      const auditPromise = logAction({
        action: 'UPDATE_MEMBER',
        entity_type: 'member',
        entity_id: completionMember.id,
        old_data: { status: oldStatus },
        new_data: { status: isWithdrawal ? 'withdrawn' : 'completed', completion_track: finalTrack, completion_note: completionNote },
      }).catch(err => console.error('Audit log failed:', err));

      const notifPromise = supabase.functions.invoke('status-change-notification', {
        body: {
          member_name_ar: completionMember.name,
          member_name_en: member?.name_en || '',
          member_email: member?.email || '',
          member_code: member?.member_code || '',
          entity: member?.entity || '',
          old_status: oldStatus,
          new_status: isWithdrawal ? 'withdrawn' : 'completed',
          completion_track: trackLabel,
          comments: completionNote || '',
          changed_by_email: user?.email || '',
        },
      }).then(r => console.log('Status change notification result:', r))
        .catch(err => console.error('Failed to send status change notification:', err));

      await Promise.allSettled([notePromise, auditPromise, notifPromise]);

      toast.success(isWithdrawal ? 'تم تسجيل الانسحاب' : 'تم تسجيل إكمال البرنامج');
      setCompletionMember(null);
      setCompletionTrack('');
      setCompletionCustomTrack('');
      setCompletionNote('');
    } catch (error) {
      console.error(error);
      toast.error('تعذر تحديث الحالة');
    } finally {
      setIsPlacing(false);
    }
  };

  // ============= BADGE HELPERS =============

  const getInviteStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" /> معلقة</Badge>;
      case 'sent':
        return <Badge variant="outline" className="gap-1 border-blue-500 text-blue-600"><Send className="h-3 w-3" /> مرسلة</Badge>;
      case 'joined':
        return <Badge className="gap-1 bg-green-600"><CheckCircle className="h-3 w-3" />انضم</Badge>;
      case 'expired':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> منتهية</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return <Badge className="gap-1 bg-red-600"><Shield className="h-3 w-3" /> مسؤول</Badge>;
      case 'task_lead':
        return <Badge className="gap-1 bg-blue-600"><ShieldCheck className="h-3 w-3" /> مشرف</Badge>;
      case 'coordinator':
        return <Badge className="gap-1 bg-purple-600"><UserCog className="h-3 w-3" /> مسؤول حساب</Badge>;
      case 'member':
        return <Badge variant="secondary" className="gap-1"><User className="h-3 w-3" /> عضو</Badge>;
      default:
        return <Badge variant="outline">{role}</Badge>;
    }
  };

  const getMemberStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      invited: 'bg-muted text-muted-foreground',
      joined: 'bg-accent/20 text-accent',
      terms_accepted: 'bg-primary/20 text-primary',
      profile_complete: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      active: 'bg-green-600 text-white',
      completed: 'bg-accent text-accent-foreground',
      exempt: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
      removed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    };
    const label = STATUS_LABELS[status as keyof typeof STATUS_LABELS];
    return <Badge className={colors[status] || 'bg-muted'}>{label?.ar || status}</Badge>;
  };

  const getMemberInvitationBadge = (invitation: any) => {
    if (!invitation) {
      return <Badge variant="outline" className="text-muted-foreground text-xs">لم ترسل</Badge>;
    }
    if (invitation.joined_at) {
      return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-xs">انضم ✓</Badge>;
    }
    if (invitation.opened_at) {
      return <Badge className="bg-accent/20 text-accent text-xs">تم الفتح</Badge>;
    }
    if (invitation.sent_at) {
      return <Badge className="bg-primary/20 text-primary text-xs">مرسلة</Badge>;
    }
    return <Badge variant="outline" className="text-muted-foreground text-xs">معلقة</Badge>;
  };

  // ============= COMPUTED VALUES =============

  const admins = users?.filter(u => u.roles?.includes('admin')) || [];
  const task_leads = users?.filter(u => u.roles?.includes('task_lead')) || [];
  const coordinatorsList = users?.filter(u => u.roles?.includes('coordinator')) || [];
  const pendingTaskLeadInvitations = invitations?.filter(i => i.status === 'pending') || [];

  // Unique entities for filter
  const entities = useMemo(() => {
    if (!members) return [];
    const unique = [...new Set(members.map(p => p.entity).filter(Boolean))];
    return unique as string[];
  }, [members]);

  // Filtered data
  const filteredUsers = useMemo(() => {
    if (!users || !Array.isArray(users)) return [];
    return users.filter((u) => {
      const term = userSearch.trim().toLowerCase();
      const roles = u.roles || [];
      const matchesSearch = !term ||
        (u.email || '').toLowerCase().includes(term) ||
        (u.name_ar || '').toLowerCase().includes(term) ||
        (u.name_en || '').toLowerCase().includes(term);
      const matchesRole = userRoleFilter === 'all' || roles.includes(userRoleFilter);
      return matchesSearch && matchesRole;
    });
  }, [users, userSearch, userRoleFilter]);

  const filteredInvitations = useMemo(() => {
    return (invitations || []).filter((i) => {
      const matchesStatus = inviteStatusFilter === 'all' || i.status === inviteStatusFilter;
      return matchesStatus;
    });
  }, [invitations, inviteStatusFilter]);

  const filteredMembers = useMemo(() => {
    if (!members) return [];
    return members.filter((p: any) => {
      const term = memberSearch.trim().toLowerCase();
      const matchesSearch = !term ||
        (p.name_ar || '').toLowerCase().includes(term) ||
        (p.name_en || '').toLowerCase().includes(term) ||
        (p.email || '').toLowerCase().includes(term) ||
        (p.member_code || '').toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesEntity = entityFilter === 'all' || p.entity === entityFilter;
      const matchesCoordinator = coordinatorFilter === 'all'
        ? true
        : (p.coordinator_ids || []).includes(coordinatorFilter);
      return matchesSearch && matchesStatus && matchesEntity && matchesCoordinator;
    });
  }, [members, memberSearch, statusFilter, entityFilter, coordinatorFilter]);

  // Pagination
  const totalMemberPages = Math.ceil(filteredMembers.length / ITEMS_PER_PAGE);
  const paginatedMembers = useMemo(() => {
    const start = (memberPage - 1) * ITEMS_PER_PAGE;
    return filteredMembers.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMembers, memberPage]);

  const getCoordinatorDisplay = (adminIds: string[] | null) => {
    if (!adminIds || adminIds.length === 0) return null;
    return adminIds.map(id => {
      const admin = coordinatorUsers?.find(a => a.user_id === id);
      return admin?.name_ar || admin?.name_en || admin?.email || id.substring(0, 8) + '...';
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">إدارة المستخدمين</h1>
            <p className="text-sm text-muted-foreground">إدارة الصلاحيات والدعوات والأعضاء</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 dark:bg-red-900/30">
                <Shield className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{admins.length}</p>
                <p className="text-xs text-muted-foreground">مسؤول</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-900/30">
                <UserCog className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{coordinatorsList.length}</p>
                <p className="text-xs text-muted-foreground">مسؤول حساب</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{task_leads.length}</p>
                <p className="text-xs text-muted-foreground">مشرف</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30">
                <User className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{members?.length || 0}</p>
                <p className="text-xs text-muted-foreground">عضو</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="members" className="space-y-4">
          <TabsList>
            <TabsTrigger value="members" className="gap-2">
              <Users className="h-4 w-4" />
              الأعضاء
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-2">
              <Shield className="h-4 w-4" />
              الصلاحيات
            </TabsTrigger>
            <TabsTrigger value="invites" className="gap-2">
              <Mail className="h-4 w-4" />
              دعوات المشرفين
            </TabsTrigger>
          </TabsList>

          {/* ============= MEMBERS TAB ============= */}
          <TabsContent value="members">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg">الأعضاء</CardTitle>
                    <Badge variant="secondary">{filteredMembers.length}</Badge>
                    {selectedMembers.size > 0 && (
                      <Badge className="bg-primary">{selectedMembers.size} محدد</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedMembers.size > 0 && (
                      <Button
                        size="sm"
                        onClick={handleBulkMemberEmailInvite}
                        disabled={sendMemberInvites.isPending}
                      >
                        {sendMemberInvites.isPending ? (
                          <RefreshCw className="h-4 w-4 ml-2 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 ml-2" />
                        )}
                        إرسال للمحددين
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSendAllMemberInvites}
                      disabled={sendMemberInvites.isPending}
                    >
                      <Mail className="h-4 w-4 ml-2" />
                      دعوة الجميع
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleExportMembers}>
                      <Download className="h-4 w-4 ml-2" />
                      تصدير
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setImportMembersOpen(true)}>
                      <Upload className="h-4 w-4 ml-2" />
                      استيراد
                    </Button>
                    <Button size="sm" onClick={() => setAddMemberOpen(true)}>
                      <UserPlus className="h-4 w-4 ml-2" />
                      إضافة
                    </Button>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-2 mt-3">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="بحث..."
                      value={memberSearch}
                      onChange={(e) => { setMemberSearch(e.target.value); setMemberPage(1); }}
                      className="pr-10 h-9"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setMemberPage(1); }}>
                    <SelectTrigger className="w-32 h-9">
                      <SelectValue placeholder="الحالة" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">كل الحالات</SelectItem>
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label.ar}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setMemberPage(1); }}>
                    <SelectTrigger className="w-32 h-9">
                      <SelectValue placeholder="المجموعة" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">كل المجموعات</SelectItem>
                      {entities.map(entity => (
                        <SelectItem key={entity} value={entity}>{entity}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isAdmin && coordinatorUsers && coordinatorUsers.length > 0 && (
                    <Select value={coordinatorFilter} onValueChange={(v) => { setCoordinatorFilter(v); setMemberPage(1); }}>
                      <SelectTrigger className="w-40 h-9">
                        <SelectValue placeholder="المنسّق" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">كل المسؤولين</SelectItem>
                        {coordinatorUsers.map(admin => (
                          <SelectItem key={admin.user_id} value={admin.user_id}>
                            {admin.name_ar || admin.name_en || admin.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={paginatedMembers.length > 0 && selectedMembers.size === paginatedMembers.length}
                          onCheckedChange={toggleSelectAllMembers}
                        />
                      </TableHead>
                      <TableHead>العضو</TableHead>
                      <TableHead>رقم العضو</TableHead>
                      <TableHead>المجموعة</TableHead>
                      <TableHead>الحالة</TableHead>
                      <TableHead>الدعوة</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {membersLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : paginatedMembers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          لا يوجد أعضاء
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedMembers.map((p: any) => {
                        const invitation = p.invitations?.[0];
                        const adminNames = getCoordinatorDisplay(p.coordinator_ids);
                        return (
                          <TableRow key={p.id}>
                            <TableCell>
                              <Checkbox
                                checked={selectedMembers.has(p.id)}
                                onCheckedChange={() => toggleMemberSelect(p.id)}
                              />
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium">{p.name_ar || p.name_en || '—'}</p>
                                <p className="text-xs text-muted-foreground">{p.email}</p>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{p.member_code || '—'}</TableCell>
                            <TableCell className="text-sm">{p.entity || '—'}</TableCell>
                            <TableCell>{getMemberStatusBadge(p.status)}</TableCell>
                            <TableCell>{getMemberInvitationBadge(invitation)}</TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="bg-popover">
                                  <DropdownMenuItem asChild>
                                    <Link to={`/admin/members/${p.id}`}>
                                      <Eye className="h-4 w-4 ml-2" /> عرض التفاصيل
                                    </Link>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleCopyMemberInviteLink(p.id, invitation?.token)}
                                  >
                                    {copiedId === p.id ? (
                                      <>
                                        <Check className="h-4 w-4 ml-2 text-green-600" />
                                        تم النسخ
                                      </>
                                    ) : (
                                      <>
                                        <LinkIcon className="h-4 w-4 ml-2" />
                                        نسخ رابط الدعوة
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleSendMemberEmailInvite(p.id)}
                                    disabled={sendMemberInvites.isPending}
                                  >
                                    <Mail className="h-4 w-4 ml-2" />
                                    {invitation?.sent_at ? 'إعادة إرسال' : 'إرسال دعوة'}
                                  </DropdownMenuItem>
                                  {isAdmin && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem onClick={() => setAssignAdminMember({
                                        id: p.id,
                                        name: p.name_ar || p.name_en || p.email,
                                        currentAdminIds: p.coordinator_ids || [],
                                        currentPrimary: p.primary_coordinator,
                                      })}>
                                        <UserCog className="h-4 w-4 ml-2" /> تعيين مسؤول
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  {p.status !== 'completed' && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem onClick={() => setCompletionMember({ id: p.id, name: p.name_ar || p.name_en || p.email })}>
                                        <Briefcase className="h-4 w-4 ml-2" /> إكمال البرنامج
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>

                {/* Pagination */}
                {totalMemberPages > 1 && (
                  <div className="border-t p-3">
                    <Pagination>
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            onClick={() => setMemberPage(p => Math.max(1, p - 1))}
                            className={memberPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                        {Array.from({ length: Math.min(5, totalMemberPages) }, (_, i) => {
                          let pageNum;
                          if (totalMemberPages <= 5) {
                            pageNum = i + 1;
                          } else if (memberPage <= 3) {
                            pageNum = i + 1;
                          } else if (memberPage >= totalMemberPages - 2) {
                            pageNum = totalMemberPages - 4 + i;
                          } else {
                            pageNum = memberPage - 2 + i;
                          }
                          return (
                            <PaginationItem key={pageNum}>
                              <PaginationLink
                                onClick={() => setMemberPage(pageNum)}
                                isActive={memberPage === pageNum}
                                className="cursor-pointer"
                              >
                                {pageNum}
                              </PaginationLink>
                            </PaginationItem>
                          );
                        })}
                        <PaginationItem>
                          <PaginationNext
                            onClick={() => setMemberPage(p => Math.min(totalMemberPages, p + 1))}
                            className={memberPage === totalMemberPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============= USERS TAB ============= */}
          <TabsContent value="users">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-lg">المستخدمون والصلاحيات</CardTitle>
                  <div className="flex gap-2">
                    <Input
                      placeholder="بحث..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-40 h-9"
                    />
                    <Select value={userRoleFilter} onValueChange={setUserRoleFilter}>
                      <SelectTrigger className="w-32 h-9">
                        <Filter className="h-3 w-3 ml-1" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">الكل</SelectItem>
                        <SelectItem value="admin">مسؤول</SelectItem>
                        <SelectItem value="coordinator">مسؤول حساب</SelectItem>
                        <SelectItem value="task_lead">مشرف</SelectItem>
                        <SelectItem value="member">عضو</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>المستخدم</TableHead>
                      <TableHead>الصلاحيات</TableHead>
                      <TableHead>تاريخ التسجيل</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersLoading ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                          لا يوجد مستخدمون
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((u) => (
                        <TableRow key={u.user_id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{u.name_ar || u.name_en || '—'}</p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {u.roles.map((role) => (
                                <span key={role}>{getRoleBadge(role)}</span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(u.created_at), 'dd/MM/yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="bg-popover">
                                {!u.roles.includes('admin') && (
                                  <DropdownMenuItem onClick={() => handleAddRole(u.user_id, 'admin')}>
                                    <Shield className="h-4 w-4 ml-2" /> ترقية إلى مسؤول
                                  </DropdownMenuItem>
                                )}
                                {!u.roles.includes('task_lead') && (
                                  <DropdownMenuItem onClick={() => handleAddRole(u.user_id, 'task_lead')}>
                                    <ShieldCheck className="h-4 w-4 ml-2" /> إضافة مشرف
                                  </DropdownMenuItem>
                                )}
                                {!u.roles.includes('coordinator') && (
                                  <DropdownMenuItem onClick={() => handleAddRole(u.user_id, 'coordinator')}>
                                    <UserCog className="h-4 w-4 ml-2" /> إضافة مسؤول حساب
                                  </DropdownMenuItem>
                                )}
                                {u.roles.length > 0 && <DropdownMenuSeparator />}
                                {u.roles.includes('task_lead') && !u.roles.includes('admin') && (
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setDeleteConfirm({ type: 'role', id: u.user_id, name: u.email, role: 'task_lead' })}
                                  >
                                    <Trash2 className="h-4 w-4 ml-2" /> إزالة المشرف
                                  </DropdownMenuItem>
                                )}
                                {u.roles.includes('coordinator') && (
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setDeleteConfirm({ type: 'role', id: u.user_id, name: u.email, role: 'coordinator' })}
                                  >
                                    <Trash2 className="h-4 w-4 ml-2" /> إزالة المنسّق
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ============= INVITES TAB ============= */}
          <TabsContent value="invites">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-lg">دعوات المشرفين ومسؤولي الحسابات</CardTitle>
                  <div className="flex gap-2">
                    <Select value={inviteStatusFilter} onValueChange={setInviteStatusFilter}>
                      <SelectTrigger className="w-32 h-9">
                        <SelectValue placeholder="الحالة" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">الكل</SelectItem>
                        <SelectItem value="pending">معلقة</SelectItem>
                        <SelectItem value="sent">مرسلة</SelectItem>
                        <SelectItem value="joined">مسجل</SelectItem>
                      </SelectContent>
                    </Select>
                    {pendingTaskLeadInvitations.length > 0 && (
                      <Button
                        size="sm"
                        onClick={handleSendAllPendingTaskLeadInvites}
                        disabled={sendTaskLeadInvites.isPending}
                      >
                        <Send className="h-4 w-4 ml-2" />
                        إرسال الكل ({pendingTaskLeadInvitations.length})
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setIsInviteDialogOpen(true)}>
                      <Plus className="h-4 w-4 ml-2" />
                      دعوة جديدة
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>المستخدم</TableHead>
                      <TableHead>نوع الصلاحية</TableHead>
                      <TableHead>الحالة</TableHead>
                      <TableHead>التاريخ</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitationsLoading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredInvitations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          لا توجد دعوات
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredInvitations.map((invitation) => (
                        <TableRow key={invitation.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{invitation.name || '—'}</p>
                              <p className="text-xs text-muted-foreground">{invitation.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {(invitation as any).intended_role === 'coordinator'
                              ? <Badge className="gap-1 bg-purple-600"><UserCog className="h-3 w-3" /> مسؤول حساب</Badge>
                              : <Badge className="gap-1 bg-blue-600"><ShieldCheck className="h-3 w-3" /> مشرف</Badge>
                            }
                          </TableCell>
                          <TableCell>{getInviteStatusBadge(invitation.status)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(invitation.created_at), 'dd/MM/yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            {invitation.status !== 'joined' && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="bg-popover">
                                  <DropdownMenuItem onClick={() => handleSendTaskLeadEmailInvite(invitation.id)}>
                                    <Mail className="h-4 w-4 ml-2" /> إرسال بريد
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleCopyTaskLeadInviteLink(invitation.token)}>
                                    <Copy className="h-4 w-4 ml-2" /> نسخ الرابط
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setDeleteConfirm({ type: 'invitation', id: invitation.id, name: invitation.email })}
                                  >
                                    <Trash2 className="h-4 w-4 ml-2" /> حذف
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ============= DIALOGS ============= */}

      {/* TaskLead Invite Dialog */}
      <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>دعوة مشرف / مسؤول حساب</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>نوع الصلاحية</Label>
              <Select
                value={inviteForm.intended_role}
                onValueChange={(v) => setInviteForm(prev => ({ ...prev, intended_role: v as 'task_lead' | 'coordinator' }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="task_lead">
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-blue-600" />
                      مشرف
                    </span>
                  </SelectItem>
                  <SelectItem value="coordinator">
                    <span className="flex items-center gap-2">
                      <UserCog className="h-4 w-4 text-purple-600" />
                      مسؤول حساب
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>البريد الإلكتروني</Label>
              <Input
                type="email"
                placeholder="user@example.com"
                value={inviteForm.email}
                onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.target.value }))}
                dir="ltr"
              />
            </div>
            <div className="space-y-2">
              <Label>الاسم (اختياري)</Label>
              <Input
                placeholder="اسم المستخدم"
                value={inviteForm.name}
                onChange={(e) => setInviteForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsInviteDialogOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleInviteTaskLead} disabled={createTaskLeadInvitation.isPending}>
              {createTaskLeadInvitation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'إرسال'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteConfirm?.type === 'invitation' ? 'حذف الدعوة' : 'إزالة الصلاحية'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteConfirm?.type === 'invitation'
                ? `هل أنت متأكد من حذف الدعوة المرسلة إلى ${deleteConfirm?.name}؟`
                : `هل أنت متأكد من إزالة صلاحية ${deleteConfirm?.role === 'coordinator' ? 'المنسّق' : 'المشرف'} من ${deleteConfirm?.name}؟`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteConfirm?.type === 'invitation') {
                  handleDeleteTaskLeadInvitation(deleteConfirm.id);
                } else if (deleteConfirm?.type === 'role' && deleteConfirm.role) {
                  handleRemoveRole(deleteConfirm.id, deleteConfirm.role);
                }
              }}
            >
              {deleteConfirm?.type === 'invitation' ? 'حذف' : 'إزالة'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Completion Dialog */}
      <Dialog open={!!completionMember} onOpenChange={(open) => !open && setCompletionMember(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              إكمال البرنامج
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              العضو: <span className="font-medium text-foreground">{completionMember?.name}</span>
            </p>
            <div className="space-y-2">
              <Label>المسار / المجموعة</Label>
              <Select value={completionTrack} onValueChange={(v) => {
                setCompletionTrack(v);
                if (v !== 'other') setCompletionCustomTrack('');
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="اختر المسار" />
                </SelectTrigger>
                <SelectContent>
                  {TRACK_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {completionTrack === 'other' && (
              <div className="space-y-2">
                <Label>اسم المجموعة / المسار</Label>
                <Input
                  placeholder="اكتب اسم المجموعة أو المسار..."
                  value={completionCustomTrack}
                  onChange={(e) => setCompletionCustomTrack(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>ملاحظة (اختياري)</Label>
              <Textarea
                placeholder="تفاصيل إضافية..."
                value={completionNote}
                onChange={(e) => setCompletionNote(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompletionMember(null)}>إلغاء</Button>
            <Button onClick={handleCompleteMember} disabled={isPlacing}>
              {isPlacing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تأكيد'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Member Dialog */}
      <AddMemberDialog open={addMemberOpen} onOpenChange={setAddMemberOpen} />

      {/* Import Members Dialog */}
      <ImportMembersDialog open={importMembersOpen} onOpenChange={setImportMembersOpen} />

      {/* Assign Account Admin Dialog */}
      <AssignCoordinatorDialog
        open={!!assignAdminMember}
        onOpenChange={(open) => !open && setAssignAdminMember(null)}
        member={assignAdminMember}
      />
    </AdminLayout>
  );
}
