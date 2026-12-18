import { useState, useMemo } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useMembers, useCreateInvitation } from '@/hooks/useMembers';
import { useSendMemberInvites } from '@/hooks/useInviteEmail';
import { STATUS_LABELS } from '@/types/auth';
import { supabase } from '@/integrations/supabase/client';
import {
  Search,
  Filter,
  Download,
  Upload,
  MoreVertical,
  Copy,
  Eye,
  UserPlus,
  Link as LinkIcon,
  Check,
  Mail,
  Send,
  RefreshCw,
  FileArchive,
  Loader2,
  Users,
  UserCheck
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { AddMemberDialog } from '@/components/admin/AddMemberDialog';
import { ImportMembersDialog } from '@/components/admin/ImportMembersDialog';
import { exportMembersToExcel } from '@/lib/excel';
import { brand } from '@/config/brand';

export default function MembersPage() {
  const { isCoordinator, isAdmin } = useAuth();
  const [showAll, setShowAll] = useState(false);
  const { data: members, isLoading } = useMembers(showAll);
  const createInvitation = useCreateInvitation();
  const sendInvites = useSendMemberInvites();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [attachmentFilter, setCvFilter] = useState<string>('all');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDownloadingCvs, setIsDownloadingCvs] = useState(false);

  // Get unique entities for filter
  const entities = useMemo(() => {
    if (!members) return [];
    const unique = [...new Set(members.map(p => p.entity).filter(Boolean))];
    return unique as string[];
  }, [members]);

  // Filter members
  const filteredMembers = useMemo(() => {
    if (!members) return [];

    return members.filter(p => {
      const matchesSearch =
        p.name_ar.toLowerCase().includes(search.toLowerCase()) ||
        p.name_en?.toLowerCase().includes(search.toLowerCase()) ||
        p.email.toLowerCase().includes(search.toLowerCase()) ||
        p.member_code.toLowerCase().includes(search.toLowerCase());

      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesEntity = entityFilter === 'all' || p.entity === entityFilter;
      const matchesDomain = domainFilter === 'all' || p.email.toLowerCase().endsWith('@' + domainFilter);
      const matchesCv = attachmentFilter === 'all' ||
        (attachmentFilter === 'uploaded' && !!(p as any).attachment_url) ||
        (attachmentFilter === 'not_uploaded' && !(p as any).attachment_url);

      return matchesSearch && matchesStatus && matchesEntity && matchesDomain && matchesCv;
    });
  }, [members, search, statusFilter, entityFilter, domainFilter, attachmentFilter]);

  // Always use production domain for invite links
  const getBaseUrl = () => 'https://your-domain.com';

  const handleCopyInviteLink = async (memberId: string, existingToken?: string) => {
    let token = existingToken;

    if (!token) {
      // Create new invitation
      try {
        const invitation = await createInvitation.mutateAsync(memberId);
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

  const handleSendEmailInvite = async (memberId: string) => {
    await sendInvites.mutateAsync([memberId]);
  };

  const handleBulkEmailInvite = async () => {
    if (selectedIds.size === 0) {
      toast.error('اختر أعضاء أولاً');
      return;
    }
    await sendInvites.mutateAsync(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const handleSendAllInvites = async () => {
    const uninvitedIds = filteredMembers
      .filter(p => p.status === 'invited')
      .map(p => p.id);

    if (uninvitedIds.length === 0) {
      toast.error('لا يوجد أعضاء بحاجة لدعوة');
      return;
    }

    await sendInvites.mutateAsync(uninvitedIds);
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredMembers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredMembers.map(p => p.id)));
    }
  };

  const handleExport = () => {
    if (!filteredMembers.length) {
      toast.error('لا توجد بيانات للتصدير');
      return;
    }
    exportMembersToExcel(filteredMembers);
    toast.success('تم تصدير البيانات بنجاح');
  };

  const handleDownloadAllCvs = async () => {
    setIsDownloadingCvs(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.access_token) {
        toast.error('يرجى تسجيل الدخول مجدداً');
        return;
      }

      const response = await supabase.functions.invoke('download-all-attachments', {});

      if (response.error) {
        throw new Error(response.error.message || 'فشل تحميل المرفقات');
      }

      // The response data is the blob
      const blob = response.data;

      // Create download link
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const date = new Date().toISOString().split('T')[0];
      a.download = `cvs_${date}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success('تم تحميل المرفقات بنجاح');
    } catch (error: any) {
      console.error('Attachment download error:', error);
      toast.error(error.message || 'فشل تحميل المرفقات');
    } finally {
      setIsDownloadingCvs(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      invited: 'bg-muted text-muted-foreground',
      joined: 'bg-accent/20 text-accent',
      terms_accepted: 'bg-primary/20 text-primary',
      profile_complete: 'bg-success/20 text-success',
      active: 'bg-success text-success-foreground',
      completed: 'bg-accent text-accent-foreground',
      exempt: 'bg-warning/20 text-warning',
      removed: 'bg-destructive/20 text-destructive',
    };

    const label = STATUS_LABELS[status as keyof typeof STATUS_LABELS];
    return (
      <Badge className={colors[status] || 'bg-muted'}>
        {label?.ar || status}
      </Badge>
    );
  };

  const getInvitationStatusBadge = (invitation: any) => {
    if (!invitation) {
      return <Badge variant="outline" className="text-muted-foreground">لم ترسل</Badge>;
    }

    if (invitation.joined_at) {
      return <Badge className="bg-success/20 text-success">انضم ✓</Badge>;
    }

    if (invitation.opened_at) {
      return <Badge className="bg-accent/20 text-accent">تم الفتح</Badge>;
    }

    if (invitation.sent_at) {
      return <Badge className="bg-primary/20 text-primary">مرسلة</Badge>;
    }

    return <Badge variant="outline" className="text-muted-foreground">معلقة</Badge>;
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold">الأعضاء</h1>
            <p className="text-muted-foreground">
              إدارة الأعضاء في برنامج {brand.name} ({filteredMembers.length} عضو)
              {selectedIds.size > 0 && (
                <span className="text-primary mr-2">• {selectedIds.size} محدد</span>
              )}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            {isCoordinator && !isAdmin && (
              <Button
                variant={showAll ? "default" : "outline"}
                onClick={() => setShowAll(!showAll)}
                className="gap-2"
              >
                {showAll ? (
                  <>
                    <Users className="h-4 w-4" />
                    عرض الكل
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" />
                    الأعضاء الخاصين بي
                  </>
                )}
              </Button>
            )}
            {selectedIds.size > 0 && (
              <Button
                variant="default"
                onClick={handleBulkEmailInvite}
                disabled={sendInvites.isPending}
              >
                {sendInvites.isPending ? (
                  <RefreshCw className="h-4 w-4 ml-2 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 ml-2" />
                )}
                إرسال دعوة للمحددين ({selectedIds.size})
              </Button>
            )}
            <Button
              variant="outline"
              onClick={handleSendAllInvites}
              disabled={sendInvites.isPending}
            >
              <Mail className="h-4 w-4 ml-2" />
              دعوة الجميع
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4 ml-2" />
              تصدير
            </Button>
            <Button
              variant="outline"
              onClick={handleDownloadAllCvs}
              disabled={isDownloadingCvs}
            >
              {isDownloadingCvs ? (
                <Loader2 className="h-4 w-4 ml-2 animate-spin" />
              ) : (
                <FileArchive className="h-4 w-4 ml-2" />
              )}
              تحميل المرفقات
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
              <Upload className="h-4 w-4 ml-2" />
              استيراد
            </Button>
            <Button onClick={() => setAddDialogOpen(true)}>
              <UserPlus className="h-4 w-4 ml-2" />
              إضافة عضو
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-wrap gap-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="بحث بالاسم، البريد، أو رقم العضو..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pr-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]">
                  <Filter className="h-4 w-4 ml-2" />
                  <SelectValue placeholder="الحالة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع الحالات</SelectItem>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label.ar}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={entityFilter} onValueChange={setEntityFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="المجموعة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع المجموعات</SelectItem>
                  {entities.map(entity => (
                    <SelectItem key={entity} value={entity}>{entity}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={domainFilter} onValueChange={setDomainFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="النطاق" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع المستويات</SelectItem>
                  {brand.emailDomains.map((d) => (
                    <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={attachmentFilter} onValueChange={setCvFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="المرفقات" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="uploaded">رفع السيرة ✓</SelectItem>
                  <SelectItem value="not_uploaded">لم يرفع السيرة ✗</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={selectedIds.size === filteredMembers.length && filteredMembers.length > 0}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead className="text-right">الاسم</TableHead>
                  <TableHead className="text-right">البريد الإلكتروني</TableHead>
                  <TableHead className="text-right">رقم العضو</TableHead>
                  <TableHead className="text-right">المجموعة</TableHead>
                  <TableHead className="text-right">الحالة</TableHead>
                  <TableHead className="text-right">حالة الدعوة</TableHead>
                  <TableHead className="text-right">الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <div className="text-muted-foreground">جاري التحميل...</div>
                    </TableCell>
                  </TableRow>
                ) : filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <div className="text-muted-foreground">لا توجد نتائج</div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => {
                    const invitation = (member as any).invitations?.[0];
                    return (
                      <TableRow key={member.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(member.id)}
                            onCheckedChange={() => toggleSelect(member.id)}
                          />
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{member.name_ar}</div>
                            {member.name_en && (
                              <div className="text-sm text-muted-foreground">{member.name_en}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{member.email}</TableCell>
                        <TableCell>{member.member_code}</TableCell>
                        <TableCell>{member.entity || '-'}</TableCell>
                        <TableCell>{getStatusBadge(member.status)}</TableCell>
                        <TableCell>{getInvitationStatusBadge(invitation)}</TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/admin/members/${member.id}`}>
                                  <Eye className="h-4 w-4 ml-2" />
                                  عرض التفاصيل
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleCopyInviteLink(member.id, invitation?.token)}
                              >
                                {copiedId === member.id ? (
                                  <>
                                    <Check className="h-4 w-4 ml-2 text-success" />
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
                                onClick={() => handleSendEmailInvite(member.id)}
                                disabled={sendInvites.isPending}
                              >
                                <Mail className="h-4 w-4 ml-2" />
                                {invitation?.status === 'sent' ? 'إعادة إرسال الدعوة' : 'إرسال دعوة بالإيميل'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Dialogs */}
      <AddMemberDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
      <ImportMembersDialog open={importDialogOpen} onOpenChange={setImportDialogOpen} />
    </AdminLayout>
  );
}
