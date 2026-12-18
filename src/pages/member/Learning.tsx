import { useState, useEffect } from 'react';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import { useCertificates, useSubmitCertificate } from '@/hooks/useGamification';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  GraduationCap,
  Plus,
  Upload,
  Loader2,
  ExternalLink,
  Clock,
  CheckCircle,
  XCircle,
  Award,
  BookOpen,
  ArrowUpLeft,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export default function LearningPage() {
  const { memberId, isAdmin, isCoordinator, user } = useAuth();
  const { data: certificates, isLoading } = useCertificates(memberId || undefined);
  const submitCertificate = useSubmitCertificate();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [externalLearningUrl, setExternalLearningUrl] = useState('');
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    certificate_name: '',
    issuing_organization: '',
    issue_date: '',
    file: null as File | null,
  });

  useEffect(() => {
    fetchExternalUrl();
  }, []);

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

      setSignedUrls(Object.fromEntries(entries));
    };

    resolveUrls();
  }, [certificates]);

  const fetchExternalUrl = async () => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'learning_external_url')
        .single();

      if (!error && data) {
        setExternalLearningUrl(data.setting_value);
      }
    } catch (error) {
      console.error('Error fetching external URL:', error);
    }
  };

  const trackExternalLearningClick = async () => {
    if (!memberId || !user) return;

    try {
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user.id,
        event_type: 'learning_click' as any,
        event_data: {
          url: externalLearningUrl,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Error tracking learning click:', error);
    }
  };

  const handleExternalLearningClick = () => {
    trackExternalLearningClick();
    if (externalLearningUrl) {
      window.open(externalLearningUrl, '_blank');
    }
  };

  // Admin/Account TaskLead preview mode
  if (!memberId && (isAdmin || isCoordinator)) {
    return (
      <MemberLayout>
        <Card className="border-yellow-500 bg-yellow-50">
          <CardContent className="py-8 text-center">
            <GraduationCap className="h-12 w-12 mx-auto mb-4 text-yellow-600" />
            <h2 className="text-xl font-bold mb-2">وضع المعاينة</h2>
            <p className="text-muted-foreground">
              أنت تتصفح كمشرف. هذه الصفحة تعرض شهادات الأعضاء.
            </p>
          </CardContent>
        </Card>
      </MemberLayout>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error('الحد الأقصى لحجم الملف هو 10 ميجابايت');
        return;
      }
      setForm((prev) => ({ ...prev, file }));
    }
  };

  const handleSubmit = async () => {
    if (!form.certificate_name || !form.file) {
      toast.error('الرجاء تعبئة جميع الحقول المطلوبة');
      return;
    }

    if (!user?.id) {
      toast.error('انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      return;
    }

    setIsUploading(true);
    try {
      // Get the member_id using the RPC function to ensure consistency with RLS
      const { data: dbMemberId, error: rpcError } = await supabase.rpc('get_member_id', {
        _user_id: user.id
      });

      if (rpcError || !dbMemberId) {
        console.error('Error getting member_id:', rpcError);
        toast.error('تعذر التحقق من هويتك، يرجى إعادة تسجيل الدخول');
        return;
      }

      // Upload file to storage - use member_id for path to match RLS policy
      const fileExt = form.file.name.split('.').pop();
      const filePath = `${dbMemberId}/certificates/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('attachments')
        .upload(filePath, form.file);

      if (uploadError) throw uploadError;

      // Submit certificate using the member_id from RPC
      await submitCertificate.mutateAsync({
        member_id: dbMemberId,
        certificate_name: form.certificate_name,
        issuing_organization: form.issuing_organization || undefined,
        certificate_url: filePath,
        issue_date: form.issue_date || undefined,
      });

      toast.success('تم رفع الشهادة بنجاح وستتم مراجعتها');
      setIsDialogOpen(false);
      setForm({ certificate_name: '', issuing_organization: '', issue_date: '', file: null });
    } catch (error: any) {
      console.error('Certificate submission error:', error);
      toast.error(error.message || 'تعذر رفع الشهادة');
    } finally {
      setIsUploading(false);
    }
  };

  const totalPoints = certificates?.reduce((sum, c) => sum + (c.points_awarded || 0), 0) || 0;
  const approvedCount = certificates?.filter((c) => c.status === 'approved').length || 0;
  const pendingCount = certificates?.filter((c) => c.status === 'pending').length || 0;

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <GraduationCap className="h-8 w-8 text-primary" />
              التعلم والتطوير
            </h1>
            <p className="text-muted-foreground">ارفع شهاداتك واحصل على نقاط</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="ml-2 h-4 w-4" />
                رفع شهادة
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>رفع شهادة جديدة</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>اسم الشهادة *</Label>
                  <Input
                    placeholder="مثال: شهادة PMP"
                    value={form.certificate_name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, certificate_name: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>الجهة المانحة</Label>
                  <Input
                    placeholder="مثال: PMI"
                    value={form.issuing_organization}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, issuing_organization: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>تاريخ الإصدار</Label>
                  <Input
                    type="date"
                    value={form.issue_date}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, issue_date: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>ملف الشهادة *</Label>
                  <div className="border-2 border-dashed rounded-lg p-4 text-center">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={handleFileChange}
                      className="hidden"
                      id="cert-upload"
                    />
                    <label
                      htmlFor="cert-upload"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      {form.file ? (
                        <span className="text-sm text-primary">{form.file.name}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          اضغط لاختيار ملف (PDF, JPG, PNG)
                        </span>
                      )}
                    </label>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>
                  إلغاء
                </Button>
                <Button onClick={handleSubmit} disabled={isUploading}>
                  {isUploading && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
                  رفع الشهادة
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* External Learning Platform Card */}
        {externalLearningUrl && (
          <Card className="bg-gradient-to-l from-blue-600/10 to-blue-600/5 border-blue-200">
            <CardContent className="py-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-blue-100">
                    <BookOpen className="h-8 w-8 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">منصة التعلم الإلكتروني</h3>
                    <p className="text-muted-foreground">
                      استكشف مئات الدورات والمحتوى التعليمي
                    </p>
                  </div>
                </div>
                <Button
                  size="lg"
                  onClick={handleExternalLearningClick}
                  className="gap-2"
                >
                  <ArrowUpLeft className="h-5 w-5" />
                  انتقل للمنصة
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-100">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">شهادات معتمدة</p>
                  <p className="text-2xl font-bold">{approvedCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-yellow-100">
                  <Clock className="h-6 w-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">قيد المراجعة</p>
                  <p className="text-2xl font-bold">{pendingCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">النقاط المكتسبة</p>
                  <p className="text-2xl font-bold">{totalPoints}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Certificates Table */}
        <Card>
          <CardHeader>
            <CardTitle>شهاداتي</CardTitle>
            <CardDescription>قائمة الشهادات المرفوعة وحالتها</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : certificates?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <GraduationCap className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>لم تقم برفع أي شهادات بعد</p>
                <p className="text-sm">ارفع شهاداتك واحصل على نقاط إضافية!</p>
              </div>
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
                    const viewUrl = signedUrls[cert.id] || cert.certificate_url;
                    return (
                      <TableRow key={cert.id}>
                        <TableCell className="font-medium">{cert.certificate_name}</TableCell>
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
                            className="flex items-center gap-1 w-fit"
                          >
                            {cert.status === 'approved' ? (
                              <CheckCircle className="h-3 w-3" />
                            ) : cert.status === 'rejected' ? (
                              <XCircle className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {cert.status === 'approved'
                              ? 'معتمد'
                              : cert.status === 'rejected'
                              ? 'مرفوض'
                              : 'قيد المراجعة'}
                          </Badge>
                          {cert.status === 'rejected' && cert.rejection_reason && (
                            <p className="text-xs text-destructive mt-1">{cert.rejection_reason}</p>
                          )}
                        </TableCell>
                        <TableCell>
                          {cert.points_awarded > 0 ? (
                            <span className="font-bold text-green-600">+{cert.points_awarded}</span>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell>
                          {viewUrl ? (
                            <a
                              href={viewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline inline-flex items-center gap-1"
                            >
                              عرض
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-sm">لا يتوفر رابط</span>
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
      </div>
    </MemberLayout>
  );
}
