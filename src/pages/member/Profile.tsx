import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MemberLayout } from '@/components/layout/MemberLayout';
import { OnboardingStepper } from '@/components/onboarding/OnboardingStepper';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { User, Upload, FileText, Check, X, Loader2 } from 'lucide-react';
import type { Database } from '@/integrations/supabase/types';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { memberId, refreshAuth, isAdmin, isCoordinator, user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [completionPercent, setCompletionPercent] = useState(0);

  const [formData, setFormData] = useState({
    name_ar: '',
    name_en: '',
    email: '',
    phone: '',
    linkedin_url: '',
    bio: '',
    skills: [] as string[],
    attachment_url: '',
  });

  const [newSkill, setNewSkill] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      if (!memberId) {
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('id', memberId)
        .single();

      if (error) {
        toast.error('فشل تحميل البيانات');
        setIsLoading(false);
        return;
      }

      if (data) {
        setFormData({
          name_ar: data.name_ar || '',
          name_en: data.name_en || '',
          email: data.email || '',
          phone: data.phone || '',
          linkedin_url: data.linkedin_url || '',
          bio: data.bio || '',
          skills: data.skills || [],
          attachment_url: data.attachment_url || '',
        });
        setCompletionPercent(data.profile_completion_percent || 0);
      }
      setIsLoading(false);
    }

    fetchProfile();
  }, [memberId]);

  const handleAddSkill = () => {
    if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
      setFormData(prev => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()]
      }));
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setFormData(prev => ({
      ...prev,
      skills: prev.skills.filter(s => s !== skill)
    }));
  };

  // Get signed URL for viewing Attachment
  const getCvSignedUrl = async (attachmentPath: string): Promise<string | null> => {
    if (!attachmentPath) return null;

    // Extract the path from full URL if needed
    let path = attachmentPath;
    if (attachmentPath.includes('/storage/v1/object/')) {
      path = attachmentPath.split('/attachments/').pop() || attachmentPath;
    }

    const { data, error } = await supabase.storage
      .from('attachments')
      .createSignedUrl(path, 3600); // 1 hour expiry

    if (error) {
      console.error('Error creating signed URL:', error);
      return null;
    }

    return data.signedUrl;
  };

  const handleViewCv = async () => {
    if (!formData.attachment_url) return;

    const signedUrl = await getCvSignedUrl(formData.attachment_url);
    if (signedUrl) {
      window.open(signedUrl, '_blank');
    } else {
      toast.error('فشل فتح المرفقات');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user?.id || !memberId) {
      toast.error('انتهت الجلسة، يرجى تسجيل الدخول مجدداً');
      return;
    }

    // Validate file type
    const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!validTypes.includes(file.type)) {
      toast.error('يرجى رفع ملف PDF أو Word فقط');
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('حجم الملف يجب أن يكون أقل من 5 ميجابايت');
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      // Use member ID as folder for RLS policy matching
      const fileName = `${memberId}/cv_${Date.now()}.${fileExt}`;

      const { error: uploadError, data: uploadData } = await supabase.storage
        .from('attachments')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Ensure RLS view path matches (store path only)
      const storedPath = uploadData?.path || fileName;
      setFormData(prev => ({ ...prev, attachment_url: storedPath }));

      // Log activity (without fake IP - will be null, server should capture real IP)
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user?.id,
        event_type: 'attachment_upload',
        event_data: { file_name: file.name },
      });

      toast.success('تم رفع المرفقات بنجاح');
    } catch (error: any) {
      toast.error('فشل رفع الملف');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!memberId) return;

    setIsSaving(true);

    try {
      const updateData: Record<string, any> = {
        name_en: formData.name_en || null,
        phone: formData.phone || null,
        linkedin_url: formData.linkedin_url || null,
        bio: formData.bio || null,
        skills: formData.skills.length > 0 ? formData.skills : null,
        attachment_url: formData.attachment_url || null,
      };

      const { error } = await supabase
        .from('members')
        .update(updateData as Database['public']['Tables']['members']['Update'])
        .eq('id', memberId);

      if (error) throw error;

      // Recalculate profile completion
      const { data: completion } = await supabase
        .rpc('calculate_profile_completion', { _member_id: memberId });

      if (completion !== null && completion !== undefined) {
        setCompletionPercent(completion);

        // If profile completion >= 60%, set profile_completed_at and update status
        if (completion >= 60) {
          await supabase
            .from('members')
            .update({
              profile_completed_at: new Date().toISOString(),
              status: 'profile_complete'
            })
            .eq('id', memberId)
            .is('profile_completed_at', null); // Only update if not already set
        }
      }


      // Log activity (server should capture real IP in production via edge function)
      await supabase.from('activity_events').insert({
        member_id: memberId,
        user_id: user?.id,
        event_type: 'profile_update',
        event_data: { updated_fields: Object.keys(formData), completion_percent: completion },
      });

      await refreshAuth();
      toast.success('تم حفظ البيانات بنجاح');

      // If profile is mostly complete, suggest tracks
      if (completion && completion >= 60) {
        navigate('/member/tracks');
      }
    } catch (error: any) {
      toast.error(error.message || 'فشل حفظ البيانات');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <MemberLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      </MemberLayout>
    );
  }

  // Show admin/account task_lead preview mode message
  if (!memberId && (isAdmin || isCoordinator)) {
    return (
      <MemberLayout>
        <div className="max-w-3xl mx-auto">
          <Card className="border-yellow-500/50 bg-yellow-500/10">
            <CardHeader>
              <CardTitle className="text-yellow-600">وضع المعاينة</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                أنت تتصفح كمشرف. لاختبار هذه الصفحة بالكامل، تحتاج إلى إنشاء سجل عضو مرتبط بحسابك.
              </p>
              <Button variant="outline" onClick={() => navigate('/admin/members')}>
                إدارة الأعضاء
              </Button>
            </CardContent>
          </Card>
        </div>
      </MemberLayout>
    );
  }

  return (
    <MemberLayout>
      <OnboardingStepper currentStep="profile" />
      <div className="max-w-3xl mx-auto space-y-6 mt-6">
        {/* Header with progress */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">الملف الشخصي</h1>
            <p className="text-muted-foreground">أكمل بياناتك للتقدم في البرنامج</p>
          </div>
          <div className="text-left">
            <div className="text-2xl font-bold text-accent">{completionPercent}%</div>
            <div className="text-sm text-muted-foreground">مكتمل</div>
          </div>
        </div>

        <Progress value={completionPercent} className="h-2" />

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              المعلومات الأساسية
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name_ar">الاسم بالعربية</Label>
                <Input
                  id="name_ar"
                  value={formData.name_ar}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name_en">الاسم بالإنجليزية</Label>
                <Input
                  id="name_en"
                  value={formData.name_en}
                  onChange={(e) => setFormData(prev => ({ ...prev, name_en: e.target.value }))}
                  placeholder="Mohammed Ahmed"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">البريد الإلكتروني</Label>
                <Input
                  id="email"
                  value={formData.email}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">رقم الجوال</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="05xxxxxxxx"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="linkedin_url">رابط LinkedIn</Label>
              <Input
                id="linkedin_url"
                value={formData.linkedin_url}
                onChange={(e) => setFormData(prev => ({ ...prev, linkedin_url: e.target.value }))}
                placeholder="https://linkedin.com/in/..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Attachment Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              المرفقات
            </CardTitle>
          </CardHeader>
          <CardContent>
            {formData.attachment_url ? (
              <div className="flex items-center justify-between p-4 bg-success/10 rounded-lg border border-success/20">
                <div className="flex items-center gap-3">
                  <Check className="h-5 w-5 text-success" />
                  <span>تم رفع المرفقات</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleViewCv}>
                    عرض
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setFormData(prev => ({ ...prev, attachment_url: '' }))}
                  >
                    تغيير
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
                <p className="text-sm text-muted-foreground mb-4">
                  اسحب الملف هنا أو انقر للاختيار (PDF أو Word)
                </p>
                <input
                  type="file"
                  id="attachment-upload"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <Button
                  variant="outline"
                  disabled={isUploading}
                  onClick={() => document.getElementById('attachment-upload')?.click()}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 ml-2 animate-spin" />
                      جاري الرفع...
                    </>
                  ) : (
                    'اختيار ملف'
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Skills & Experience */}
        <Card>
          <CardHeader>
            <CardTitle>المهارات والخبرات</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bio">ملخص الخبرات</Label>
              <Textarea
                id="bio"
                value={formData.bio}
                onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                placeholder="اكتب نبذة موجزة عنك وعما تحب صنعه..."
                rows={4}
              />
            </div>

            <div className="space-y-2">
              <Label>المهارات</Label>
              <div className="flex gap-2">
                <Input
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="أضف مهارة..."
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                />
                <Button type="button" onClick={handleAddSkill}>
                  إضافة
                </Button>
              </div>

              {formData.skills.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {formData.skills.map(skill => (
                    <Badge key={skill} variant="secondary" className="gap-1">
                      {skill}
                      <button onClick={() => handleRemoveSkill(skill)}>
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="border-t pt-6">
            <Button
              className="w-full"
              size="lg"
              onClick={handleSave}
              disabled={isSaving}
            >
              {isSaving ? 'جاري الحفظ...' : 'حفظ والمتابعة'}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </MemberLayout>
  );
}
