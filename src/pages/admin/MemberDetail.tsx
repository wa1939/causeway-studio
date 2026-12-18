import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import { useAuth } from '@/contexts/AuthContext';
import { useMember, useCreateInvitation, useAddAdminNote } from '@/hooks/useMembers';
import { useCoordinatorUsers } from '@/hooks/useCoordinators';
import { useAddCostEntry } from '@/hooks/useCosts';
import { TRACK_OPTIONS } from '@/types/auth';
import { STATUS_LABELS, TRACK_LABELS } from '@/types/auth';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useCertificates, useTasks, useCheckinLogs } from '@/hooks/useGamification';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Calendar,
  Check,
  ClipboardCheck,
  ClipboardList,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  NotebookPen,
  Phone,
  Star,
  Users,
  Video,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('ar-SA') : '—';

export default function MemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: member, isLoading } = useMember(id || null);
  const createInvitation = useCreateInvitation();
  const addNote = useAddAdminNote();
  const addCostEntry = useAddCostEntry();

  // Fetch member's certificates, task tasks, and checkin logs
  const { data: memberCertificates } = useCertificates(id || undefined);
  const { data: memberCheckins } = useCheckinLogs(id || undefined);
  const { data: coordinatorUsers } = useCoordinatorUsers();
  const { data: allTasks } = useTasks();

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [isDownloadingCv, setIsDownloadingCv] = useState(false);
  const [certSignedUrls, setCertSignedUrls] = useState<Record<string, string>>({});
  const [checkinProofUrls, setCheckinProofUrls] = useState<Record<string, string>>({});
  const [costForm, setCostForm] = useState({
    cost_type: 'committed' as 'committed' | 'activated',
    category: '',
    amount: '',
    incurred_at: '',
    description: '',
  });

  // Filter tasks for this specific member
  const memberTasks = allTasks?.filter(
    t => t.member_id === id &&
    ['claimed', 'in_progress', 'submitted', 'approved', 'rejected'].includes(t.status)
  ) || [];

  // Generate signed URLs for certificates
  useEffect(() => {
    const generateCertUrls = async () => {
      if (!memberCertificates || memberCertificates.length === 0) return;

      const urls: Record<string, string> = {};
      for (const cert of memberCertificates) {
        if (cert.certificate_url) {
          try {
            let path = cert.certificate_url;
            if (path.includes('/storage/v1/object/')) {
              path = path.split('/certificates/').pop() || path;
            }

            const { data, error } = await supabase.storage
              .from('certificates')
              .createSignedUrl(path, 86400); // 24 hours

            if (!error && data?.signedUrl) {
              urls[cert.id] = data.signedUrl;
            }
          } catch (err) {
            console.error('Error generating signed URL for certificate:', cert.id, err);
          }
        }
      }
      setCertSignedUrls(urls);
    };

    generateCertUrls();
  }, [memberCertificates]);

  // Generate signed URLs for checkin proofs
  useEffect(() => {
    const resolveProofs = async () => {
      if (!memberCheckins || memberCheckins.length === 0) return;
      const urls: Record<string, string> = {};
      for (const checkin of memberCheckins) {
        if (!checkin.proof_url) continue;
        if (checkin.proof_url.startsWith('http')) {
          urls[checkin.id] = checkin.proof_url;
          continue;
        }
        try {
          const { data, error } = await supabase.storage
            .from('attachments')
            .createSignedUrl(checkin.proof_url, 86400);
          if (!error && data?.signedUrl) {
            urls[checkin.id] = data.signedUrl;
          }
        } catch (err) {
          console.error('Error generating signed URL for checkin proof:', checkin.id, err);
        }
      }
      setCheckinProofUrls(urls);
    };
    resolveProofs();
  }, [memberCheckins]);

  const handleDownloadCv = async () => {
    if (!member?.attachment_url) {
      toast.error('لا توجد مرفق مرفوعة');
      return;
    }

    setIsDownloadingCv(true);
    try {
      // Extract path - handle both full URLs and plain paths
      let path = member.attachment_url;
      if (path.includes('/storage/v1/object/')) {
        path = path.split('/attachments/').pop() || path;
      }

      const { data, error } = await supabase.storage
        .from('attachments')
        .createSignedUrl(path, 3600); // 1 hour expiry

      if (error) throw error;

      // Open in new tab for viewing/downloading
      window.open(data.signedUrl, '_blank');
    } catch (error: any) {
      console.error('Attachment download error:', error);
      toast.error('تعذر تحميل المرفقات');
    } finally {
      setIsDownloadingCv(false);
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  if (!member) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          لم يتم العثور على العضو
        </div>
      </AdminLayout>
    );
  }

  const invitation = (member as any).invitations?.[0];
  const terms = (member as any).terms_acceptance;
  const trackPreferences = (member as any).track_preferences || [];
  const costLedger = (member as any).cost_ledger || [];
  const adminNotes = (member as any).admin_notes || [];

  const statusLabel = STATUS_LABELS[member.status as keyof typeof STATUS_LABELS];

  const handleCopyInviteLink = async () => {
    let token = invitation?.token;

    if (!token) {
      try {
        const invitationRow = await createInvitation.mutateAsync(member.id);
        token = invitationRow.token;
      } catch (error) {
        toast.error('تعذر إنشاء رابط الدعوة');
        return;
      }
    }

    const inviteLink = `https://your-domain.com/register?token=${token}`;
    await navigator.clipboard.writeText(inviteLink);
    setCopiedId(member.id);
    toast.success('تم نسخ رابط الدعوة');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) {
      toast.error('أضف نص الملاحظة أولاً');
      return;
    }

    try {
      await addNote.mutateAsync({
        memberId: member.id,
        note: noteText.trim(),
        createdBy: user?.id,
      });
      setNoteText('');
      toast.success('تم حفظ الملاحظة');
    } catch (error: any) {
      toast.error(error.message || 'تعذر حفظ الملاحظة');
    }
  };

  const handleAddCost = async () => {
    if (!costForm.category || !costForm.amount) {
      toast.error('أدخل المبلغ والتصنيف');
      return;
    }

    try {
      await addCostEntry.mutateAsync({
        member_id: member.id,
        cost_type: costForm.cost_type,
        category: costForm.category,
        amount: parseFloat(costForm.amount),
        description: costForm.description || null,
        incurred_at: costForm.incurred_at || null,
        currency: 'SAR',
        created_by: user?.id || null,
      });

      setCostForm({
        cost_type: 'committed',
        category: '',
        amount: '',
        incurred_at: '',
        description: '',
      });
      toast.success('تم إضافة تكلفة');
    } catch (error: any) {
      toast.error(error.message || 'تعذر إضافة التكلفة');
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">{member.name_ar}</h1>
              <p className="text-sm text-muted-foreground">{member.email}</p>
            </div>
          </div>
          <Badge className={statusLabel?.color}>{statusLabel?.ar || member.status}</Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>البيانات الأساسية</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <InfoRow label="الاسم (EN)" value={member.name_en || '—'} />
              <InfoRow label="الجوال" value={member.phone || '—'} />
              <InfoRow label="المجموعة" value={member.entity || '—'} />
              <InfoRow label="رقم العضو" value={member.member_code} />
              <InfoRow label="مجال الاهتمام" value={member.category || '—'} />
              <InfoRow label="المدينة" value={member.location || '—'} />
              <InfoRow
                label="المنسّق"
                value={
                  member.primary_coordinator
                    ? (coordinatorUsers?.find(u => u.user_id === member.primary_coordinator)?.name_ar
                       || coordinatorUsers?.find(u => u.user_id === member.primary_coordinator)?.name_en
                       || coordinatorUsers?.find(u => u.user_id === member.primary_coordinator)?.email
                       || '—')
                    : '—'
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>الدعوة وشروط العضوية</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">رابط الدعوة</p>
                  <p className="text-sm">{invitation?.status || 'غير منشأ'}</p>
                </div>
                <Button size="sm" variant="outline" onClick={handleCopyInviteLink}>
                  {copiedId === member.id ? (
                    <>
                      <Check className="ml-2 h-4 w-4 text-success" />
                      تم النسخ
                    </>
                  ) : (
                    <>
                      <Copy className="ml-2 h-4 w-4" />
                      نسخ الرابط
                    </>
                  )}
                </Button>
              </div>

              <div className="rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">قبول شروط العضوية</p>
                  <Badge variant={terms ? 'secondary' : 'outline'}>
                    {terms ? 'تم القبول' : 'بانتظار الموافقة'}
                  </Badge>
                </div>
                {terms && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {formatDate(terms.accepted_at)} - الإصدار {terms.terms_version}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Completion Info Card - Only shown for completed members */}
        {member.status === 'completed' && (
          <Card className="border-accent/30 bg-accent/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-accent">
                <Briefcase className="h-5 w-5" />
                معلومات الإكمال
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">مسار الإكمال</p>
                <p className="font-medium">
                  {member.completion_track
                    ? (TRACK_OPTIONS.find(t => t.value === member.completion_track)?.label || member.completion_track)
                    : '—'}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">تاريخ الإكمال</p>
                <p className="font-medium">{formatDate(member.completion_date)}</p>
              </div>
              {member.completion_note && (
                <div className="rounded-lg border p-3 md:col-span-2 lg:col-span-4">
                  <p className="text-xs text-muted-foreground">ملاحظة الإكمال</p>
                  <p className="font-medium whitespace-pre-wrap">{member.completion_note}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Documents Section - Attachment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              المستندات
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-muted-foreground" />
                <div>
                  <p className="font-medium">المرفقات</p>
                  <p className="text-sm text-muted-foreground">
                    {member.attachment_url ? 'تم الرفع' : 'لم يتم الرفع بعد'}
                  </p>
                </div>
              </div>
              {member.attachment_url ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadCv}
                  disabled={isDownloadingCv}
                >
                  {isDownloadingCv ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Download className="ml-2 h-4 w-4" />
                      تحميل
                    </>
                  )}
                </Button>
              ) : (
                <Badge variant="outline">غير متاح</Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Track Preferences, Task Tasks, Certificates - Full Width Grid */}
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Track Preferences - Enhanced */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                تفضيلات المسارات
              </CardTitle>
              <Badge variant="outline">{trackPreferences.length} مسار</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {trackPreferences.length === 0 && (
                <p className="text-sm text-muted-foreground">لا توجد تفضيلات محددة</p>
              )}
              {trackPreferences.map((pref: any) => (
                <div
                  key={pref.id}
                  className="rounded-lg border p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{TRACK_LABELS[pref.track as keyof typeof TRACK_LABELS]?.ar || pref.track}</p>
                    <Badge variant={pref.is_eligible ? 'secondary' : 'outline'}>
                      {pref.is_eligible ? 'مؤهل' : 'غير مؤهل'}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground space-y-1">
                    <p>الأولوية: {pref.priority || '-'}</p>
                    {pref.status && <p>الحالة: {pref.status}</p>}
                    {pref.applied_at && <p>تاريخ التقديم: {formatDate(pref.applied_at)}</p>}
                    {pref.eligibility_reason && (
                      <p className="text-xs mt-1 p-2 bg-muted rounded">
                        {pref.eligibility_reason}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Task Tasks Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5" />
                مشاريع المهام
              </CardTitle>
              <Badge variant="outline">{memberTasks.length} مشروع</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {memberTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">لا توجد مشاريع مسجلة</p>
              ) : (
                memberTasks.map((task: any) => {
                  const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
                    claimed: { label: 'محجوز', variant: 'outline' },
                    in_progress: { label: 'قيد التنفيذ', variant: 'secondary' },
                    submitted: { label: 'مقدم للمراجعة', variant: 'default' },
                    approved: { label: 'معتمد', variant: 'secondary' },
                    rejected: { label: 'مرفوض', variant: 'destructive' },
                  };
                  const config = statusConfig[task.status] || { label: task.status, variant: 'outline' as const };

                  return (
                    <div key={task.id} className="rounded-lg border p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-sm line-clamp-2">{task.title}</p>
                        <Badge variant={config.variant} className="shrink-0">
                          {config.label}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        <span>{task.estimated_hours} ساعة</span>
                        {task.points_awarded > 0 && (
                          <span className="text-primary font-medium">{task.points_awarded} نقطة</span>
                        )}
                      </div>
                      {task.task_lead_rating && (
                        <div className="flex items-center gap-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3 w-3 ${i < task.task_lead_rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted'}`}
                            />
                          ))}
                        </div>
                      )}
                      {task.approved_at && (
                        <p className="text-xs text-muted-foreground">
                          تاريخ الاعتماد: {formatDate(task.approved_at)}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Certificates Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5" />
                الشهادات
              </CardTitle>
              <Badge variant="outline">{memberCertificates?.length || 0} شهادة</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {(!memberCertificates || memberCertificates.length === 0) ? (
                <p className="text-sm text-muted-foreground">لا توجد شهادات مسجلة</p>
              ) : (
                memberCertificates.map((cert) => {
                  const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
                    pending: { label: 'قيد المراجعة', variant: 'outline' },
                    approved: { label: 'معتمد', variant: 'secondary' },
                    rejected: { label: 'مرفوض', variant: 'destructive' },
                  };
                  const config = statusConfig[cert.status] || { label: cert.status, variant: 'outline' as const };
                  const signedUrl = certSignedUrls[cert.id];

                  return (
                    <div key={cert.id} className="rounded-lg border p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-sm line-clamp-2">{cert.certificate_name}</p>
                        <Badge variant={config.variant} className="shrink-0">
                          {config.label}
                        </Badge>
                      </div>
                      {cert.issuing_organization && (
                        <p className="text-xs text-muted-foreground">{cert.issuing_organization}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {cert.issue_date && <span>تاريخ الإصدار: {formatDate(cert.issue_date)}</span>}
                        {cert.points_awarded > 0 && (
                          <span className="text-primary font-medium">{cert.points_awarded} نقطة</span>
                        )}
                      </div>
                      {signedUrl ? (
                        <a
                          href={signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          عرض الشهادة
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : cert.certificate_url ? (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          جاري التحميل...
                        </span>
                      ) : null}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Checkin Logs Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              سجل المتابعة
            </CardTitle>
            <Badge variant="outline">{memberCheckins?.length || 0} متابعة</Badge>
          </CardHeader>
          <CardContent>
            {(!memberCheckins || memberCheckins.length === 0) ? (
              <p className="text-sm text-muted-foreground">لا توجد متابعات مسجلة</p>
            ) : (
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>الشركة</TableHead>
                      <TableHead>التاريخ</TableHead>
                      <TableHead>النوع</TableHead>
                      <TableHead>النقاط</TableHead>
                      <TableHead>الإثبات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {memberCheckins.map((checkin) => {
                      const typeLabels: Record<string, { label: string; icon: typeof Phone }> = {
                        phone: { label: 'هاتفية', icon: Phone },
                        video: { label: 'فيديو', icon: Video },
                        in_person: { label: 'حضورية', icon: Users },
                      };
                      const typeInfo = typeLabels[checkin.checkin_type] || { label: checkin.checkin_type, icon: Briefcase };
                      const TypeIcon = typeInfo.icon;
                      const proofUrl = checkinProofUrls[checkin.id];

                      return (
                        <TableRow key={checkin.id}>
                          <TableCell className="font-medium">{checkin.counterpart}</TableCell>
                          <TableCell>
                            {format(new Date(checkin.checkin_date), 'dd MMM yyyy', { locale: ar })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="flex items-center gap-1 w-fit">
                              <TypeIcon className="h-3 w-3" />
                              {typeInfo.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="font-bold text-green-600">+{checkin.points_awarded}</span>
                          </TableCell>
                          <TableCell>
                            {proofUrl ? (
                              <a
                                href={proofUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover:underline inline-flex items-center gap-1 text-xs"
                              >
                                عرض
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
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

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <NotebookPen className="h-5 w-5" />
              التحديثات
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-2 md:flex-row">
              <Textarea
                className="flex-1"
                placeholder="اكتب تحديثاً..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <Button className="md:w-40" onClick={handleAddNote}>
                إضافة تحديث
              </Button>
            </div>

            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>التحديث</TableHead>
                    <TableHead>التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adminNotes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-sm text-muted-foreground">
                        لا توجد تحديثات بعد
                      </TableCell>
                    </TableRow>
                  ) : (
                    adminNotes.map((note: any) => (
                      <TableRow key={note.id}>
                        <TableCell>{note.note}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDate(note.created_at)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Cost Ledger Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              سجل التكاليف
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <Select
                  value={costForm.cost_type}
                  onValueChange={(val) =>
                    setCostForm((prev) => ({ ...prev, cost_type: val as 'committed' | 'activated' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="نوع التكلفة" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="committed">مرصودة</SelectItem>
                    <SelectItem value="activated">مفعلة</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="التصنيف"
                  value={costForm.category}
                  onChange={(e) => setCostForm((prev) => ({ ...prev, category: e.target.value }))}
                />
                <Input
                  type="number"
                  placeholder="المبلغ"
                  value={costForm.amount}
                  onChange={(e) => setCostForm((prev) => ({ ...prev, amount: e.target.value }))}
                />
                <Input
                  type="date"
                  value={costForm.incurred_at}
                  onChange={(e) => setCostForm((prev) => ({ ...prev, incurred_at: e.target.value }))}
                />
              </div>
              <div className="flex gap-2">
                <Textarea
                  className="flex-1"
                  placeholder="ملاحظات"
                  value={costForm.description}
                  onChange={(e) => setCostForm((prev) => ({ ...prev, description: e.target.value }))}
                  rows={1}
                />
                <Button size="sm" onClick={handleAddCost}>
                  إضافة تكلفة
                </Button>
              </div>
            </div>

            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>النوع</TableHead>
                    <TableHead>التصنيف</TableHead>
                    <TableHead>المبلغ</TableHead>
                    <TableHead>التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {costLedger.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                        لا توجد تكاليف مسجلة
                      </TableCell>
                    </TableRow>
                  ) : (
                    costLedger.map((cost: any) => (
                      <TableRow key={cost.id}>
                        <TableCell>
                          <Badge variant="secondary">
                            {cost.cost_type === 'committed' ? 'مرصودة' : 'مفعلة'}
                          </Badge>
                        </TableCell>
                        <TableCell>{cost.category}</TableCell>
                        <TableCell>{cost.amount} ر.س</TableCell>
                        <TableCell>{formatDate(cost.incurred_at)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value ?? '—'}</p>
    </div>
  );
}
