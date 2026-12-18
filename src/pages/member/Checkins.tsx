import { useEffect, useState } from 'react';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { useCheckinLogs, useLogCheckin, usePointRules } from '@/hooks/useGamification';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Briefcase,
  Plus,
  Upload,
  Loader2,
  ExternalLink,
  Phone,
  Video,
  Users,
  Award,
  Calendar,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const checkinTypeLabels = {
  online: { label: 'عن بُعد', icon: Video },
  message: { label: 'رسالة مكتوبة', icon: Phone },
  in_person: { label: 'حضورية', icon: Users },
};

export default function CheckinsPage() {
  const { memberId, isAdmin, user } = useAuth();
  const { data: checkins, isLoading } = useCheckinLogs(memberId || undefined);
  const { data: rules } = usePointRules();
  const logCheckin = useLogCheckin();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [signedProofUrls, setSignedProofUrls] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    counterpart: '',
    checkin_date: '',
    checkin_type: '' as 'online' | 'in_person' | 'message' | '',
    notes: '',
    file: null as File | null,
  });

  const checkinPointsValue =
    rules?.find((r) => r.action_slug === 'checkin_attended')?.points_value || 50;

  useEffect(() => {
    const resolveProofs = async () => {
      if (!checkins) return;
      const entries: [string, string][] = [];
      for (const checkin of checkins) {
        const url = checkin.proof_url;
        if (!url) {
          entries.push([checkin.id, '']);
          continue;
        }

        if (url.startsWith('http')) {
          entries.push([checkin.id, url]);
          continue;
        }

        const { data, error } = await supabase.storage.from('attachments').createSignedUrl(url, 60 * 60 * 24);
        if (!error && data?.signedUrl) {
          entries.push([checkin.id, data.signedUrl]);
        } else {
          entries.push([checkin.id, '']);
        }
      }
      setSignedProofUrls(Object.fromEntries(entries));
    };

    resolveProofs();
  }, [checkins]);

  // Admin preview mode
  if (!memberId && isAdmin) {
    return (
      <MemberLayout>
        <Card className="border-yellow-500 bg-yellow-50">
          <CardContent className="py-8 text-center">
            <Briefcase className="h-12 w-12 mx-auto mb-4 text-yellow-600" />
            <h2 className="text-xl font-bold mb-2">وضع المعاينة</h2>
            <p className="text-muted-foreground">
              أنت تتصفح كمشرف. هذه الصفحة تعرض سجل متابعات الأعضاء.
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
    if (!form.counterpart || !form.checkin_date || !form.checkin_type || !memberId) {
      toast.error('الرجاء تعبئة جميع الحقول المطلوبة');
      return;
    }

    if (!user?.id) {
      toast.error('انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      return;
    }

    setIsUploading(true);
    try {
      let proofUrl: string | undefined;

      // Upload proof file if provided
      if (form.file) {
        // Get the member_id using the RPC function to ensure consistency with RLS
        const { data: dbMemberId, error: rpcError } = await supabase.rpc('get_member_id', {
          _user_id: user.id
        });

        if (rpcError || !dbMemberId) {
          console.error('Error getting member_id:', rpcError);
          toast.error('تعذر التحقق من هويتك، يرجى إعادة تسجيل الدخول');
          return;
        }

        const fileExt = form.file.name.split('.').pop();
        // Use member_id for path to match RLS policy (same pattern as certificates)
        const fileName = `${dbMemberId}/checkins/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('attachments')
          .upload(fileName, form.file);

        if (uploadError) throw uploadError;

        proofUrl = fileName;
      }

      // Log checkin
      await logCheckin.mutateAsync({
        member_id: memberId,
        counterpart: form.counterpart,
        checkin_date: form.checkin_date,
        checkin_type: form.checkin_type,
        proof_url: proofUrl,
        notes: form.notes || undefined,
      });

      toast.success(`تم تسجيل المتابعة! حصلت على ${checkinPointsValue} نقطة 🎉`);
      setIsDialogOpen(false);
      setForm({
        counterpart: '',
        checkin_date: '',
        checkin_type: '',
        notes: '',
        file: null,
      });
    } catch (error: any) {
      toast.error(error.message || 'تعذر تسجيل المتابعة');
    } finally {
      setIsUploading(false);
    }
  };

  const totalPoints = checkins?.reduce((sum, i) => sum + (i.points_awarded || 0), 0) || 0;
  const totalCheckins = checkins?.length || 0;

  return (
    <MemberLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Briefcase className="h-8 w-8 text-primary" />
              سجل المتابعة
            </h1>
            <p className="text-muted-foreground">سجّل متابعاتك واحصل على نقاط</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="ml-2 h-4 w-4" />
                تسجيل متابعة
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>تسجيل متابعة جديدة</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>اسم الشركة *</Label>
                  <Input
                    placeholder="مثال: شركة أرامكو"
                    value={form.counterpart}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, counterpart: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>تاريخ المتابعة *</Label>
                  <Input
                    type="date"
                    value={form.checkin_date}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, checkin_date: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>نوع المتابعة *</Label>
                  <Select
                    value={form.checkin_type}
                    onValueChange={(value) =>
                      setForm((prev) => ({
                        ...prev,
                        checkin_type: value as 'online' | 'in_person' | 'message',
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="اختر نوع المتابعة" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="online">
                        <span className="flex items-center gap-2">
                          <Phone className="h-4 w-4" />
                          هاتفية
                        </span>
                      </SelectItem>
                      <SelectItem value="message">
                        <span className="flex items-center gap-2">
                          <Video className="h-4 w-4" />
                          فيديو
                        </span>
                      </SelectItem>
                      <SelectItem value="in_person">
                        <span className="flex items-center gap-2">
                          <Users className="h-4 w-4" />
                          حضورية
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>ملاحظات</Label>
                  <Textarea
                    placeholder="أي ملاحظات إضافية..."
                    value={form.notes}
                    onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>إثبات (اختياري)</Label>
                  <div className="border-2 border-dashed rounded-lg p-4 text-center">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.eml"
                      onChange={handleFileChange}
                      className="hidden"
                      id="proof-upload"
                    />
                    <label
                      htmlFor="proof-upload"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      {form.file ? (
                        <span className="text-sm text-primary">{form.file.name}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          ارفع دعوة المتابعة أو البريد الإلكتروني
                        </span>
                      )}
                    </label>
                  </div>
                </div>
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-3">
                  <Award className="h-6 w-6 text-green-600" />
                  <div>
                    <p className="font-medium text-green-800">
                      ستحصل على {checkinPointsValue} نقطة
                    </p>
                    <p className="text-xs text-green-600">فور تسجيل المتابعة</p>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>
                  إلغاء
                </Button>
                <Button onClick={handleSubmit} disabled={isUploading || logCheckin.isPending}>
                  {(isUploading || logCheckin.isPending) && (
                    <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  )}
                  تسجيل المتابعة
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10">
                  <Calendar className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">إجمالي سجلات المتابعة</p>
                  <p className="text-2xl font-bold">{totalCheckins}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-100">
                  <Award className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">النقاط المكتسبة</p>
                  <p className="text-2xl font-bold">{totalPoints}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Checkins Table */}
        <Card>
          <CardHeader>
            <CardTitle>سجل متابعاتي</CardTitle>
            <CardDescription>كل المتابعات التي سجّلتها</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : checkins?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>لم تسجّل أي متابعة بعد</p>
                <p className="text-sm">سجّل متابعاتك واحصل على نقاط!</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الشركة</TableHead>
                    <TableHead>تاريخ المتابعة</TableHead>
                    <TableHead>النوع</TableHead>
                    <TableHead>النقاط</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
          {checkins?.map((checkin) => {
            const TypeIcon =
              checkinTypeLabels[checkin.checkin_type]?.icon || Briefcase;
            const viewUrl = signedProofUrls[checkin.id] || checkin.proof_url;
            return (
              <TableRow key={checkin.id}>
                        <TableCell className="font-medium">{checkin.counterpart}</TableCell>
                        <TableCell>
                          {format(new Date(checkin.checkin_date), 'dd MMM yyyy', {
                            locale: ar,
                          })}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="flex items-center gap-1 w-fit">
                            <TypeIcon className="h-3 w-3" />
                            {checkinTypeLabels[checkin.checkin_type]?.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="font-bold text-green-600">
                            +{checkin.points_awarded}
                          </span>
                        </TableCell>
                        <TableCell>
                        {viewUrl ? (
                          <a
                            href={viewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline inline-flex items-center gap-1"
                          >
                            الإثبات
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground text-xs">لا يوجد إثبات</span>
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
