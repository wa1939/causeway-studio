import { useState, useEffect } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCostSettings, useUpsertCostSetting } from '@/hooks/useCosts';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Settings2, Save, Megaphone, Eye, RotateCcw } from 'lucide-react';
import { NotifyEmailsTaskLead } from '@/components/admin/NotifyEmailsTaskLead';

export default function SettingsPage() {
  const { data: settings, isLoading } = useCostSettings();
  const upsert = useUpsertCostSetting();

  const [form, setForm] = useState({
    id: '',
    setting_key: '',
    setting_value: '',
    description: '',
  });

  // Popup notification state
  const [popupEnabled, setPopupEnabled] = useState(false);
  const [popupTitle, setPopupTitle] = useState('');
  const [popupContent, setPopupContent] = useState('');
  const [popupLink, setPopupLink] = useState('');
  const [popupViewCount, setPopupViewCount] = useState(0);
  const [popupSaving, setPopupSaving] = useState(false);

  useEffect(() => {
    async function loadPopupSettings() {
      const { data } = await supabase
        .from('app_settings')
        .select('setting_key, setting_value')
        .in('setting_key', ['popup_enabled', 'popup_title', 'popup_content', 'popup_link', 'popup_view_count']);
      if (!data) return;
      const map = Object.fromEntries(data.map((r) => [r.setting_key, r.setting_value]));
      setPopupEnabled(map['popup_enabled'] === 'true');
      setPopupTitle(map['popup_title'] || '');
      setPopupContent(map['popup_content'] || '');
      setPopupLink(map['popup_link'] || '');
      setPopupViewCount(parseInt(map['popup_view_count'] || '0', 10));
    }
    loadPopupSettings();
  }, []);

  const handleSavePopup = async () => {
    setPopupSaving(true);
    try {
      const entries = [
        { setting_key: 'popup_enabled', setting_value: popupEnabled ? 'true' : 'false' },
        { setting_key: 'popup_title', setting_value: popupTitle },
        { setting_key: 'popup_content', setting_value: popupContent },
        { setting_key: 'popup_link', setting_value: popupLink },
      ];
      for (const entry of entries) {
        await supabase
          .from('app_settings')
          .upsert(entry, { onConflict: 'setting_key' });
      }
      toast.success('تم حفظ إعدادات الإشعار');
    } catch {
      toast.error('تعذر الحفظ');
    } finally {
      setPopupSaving(false);
    }
  };

  const handleResetViewCount = async () => {
    await supabase
      .from('app_settings')
      .upsert({ setting_key: 'popup_view_count', setting_value: '0' }, { onConflict: 'setting_key' });
    setPopupViewCount(0);
    toast.success('تم تصفير العداد');
  };

  const handleEdit = (id: string) => {
    const current = settings?.find((s) => s.id === id);
    if (!current) return;
    setForm({
      id: current.id,
      setting_key: current.setting_key,
      setting_value: current.setting_value.toString(),
      description: current.description || '',
    });
  };

  const handleSave = async () => {
    if (!form.setting_key || !form.setting_value) {
      toast.error('أدخل المفتاح والقيمة');
      return;
    }

    try {
      await upsert.mutateAsync({
        id: form.id || undefined,
        setting_key: form.setting_key,
        setting_value: Number(form.setting_value),
        description: form.description || null,
      });

      setForm({ id: '', setting_key: '', setting_value: '', description: '' });
      toast.success('تم الحفظ');
    } catch (error: any) {
      toast.error(error.message || 'تعذر الحفظ');
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">الإعدادات</h1>
            <p className="text-muted-foreground">إعداد قيم التكاليف أو السياسات المالية</p>
          </div>
        </div>

        {/* Popup Notification TaskLead */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-5 w-5" />
                إشعار منبثق للأعضاء
              </CardTitle>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-md bg-muted px-3 py-1.5 text-sm">
                  <Eye className="h-4 w-4 text-muted-foreground" />
                  <span className="font-semibold">{popupViewCount}</span>
                  <span className="text-muted-foreground">مشاهدة</span>
                </div>
                <Button variant="ghost" size="icon" onClick={handleResetViewCount} title="تصفير العداد">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch
                id="popup-toggle"
                checked={popupEnabled}
                onCheckedChange={setPopupEnabled}
              />
              <Label htmlFor="popup-toggle">
                {popupEnabled ? 'مفعّل — سيظهر للأعضاء' : 'معطّل'}
              </Label>
            </div>
            <Input
              placeholder="عنوان الإشعار"
              value={popupTitle}
              onChange={(e) => setPopupTitle(e.target.value)}
            />
            <Textarea
              placeholder="محتوى الإشعار"
              value={popupContent}
              onChange={(e) => setPopupContent(e.target.value)}
              rows={4}
            />
            <Input
              placeholder="رابط (اختياري) — مثال: رابط استبيان"
              value={popupLink}
              onChange={(e) => setPopupLink(e.target.value)}
              dir="ltr"
            />
            <Button onClick={handleSavePopup} disabled={popupSaving}>
              <Save className="ml-2 h-4 w-4" />
              {popupSaving ? 'جاري الحفظ...' : 'حفظ'}
            </Button>
          </CardContent>
        </Card>

        {/* Status Change Notification Emails */}
        <NotifyEmailsTaskLead />

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="md:col-span-1">
            <CardHeader className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="h-5 w-5" />
                إنشاء / تحديث
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="المفتاح - مثال: max_budget"
                value={form.setting_key}
                onChange={(e) => setForm((prev) => ({ ...prev, setting_key: e.target.value }))}
              />
              <Input
                type="number"
                placeholder="القيمة"
                value={form.setting_value}
                onChange={(e) => setForm((prev) => ({ ...prev, setting_value: e.target.value }))}
              />
              <Textarea
                placeholder="الوصف (اختياري)"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              />
              <Button className="w-full" onClick={handleSave}>
                <Save className="ml-2 h-4 w-4" />
                حفظ
              </Button>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>إعدادات التكاليف</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المفتاح</TableHead>
                    <TableHead>القيمة</TableHead>
                    <TableHead>الوصف</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                        جاري التحميل...
                      </TableCell>
                    </TableRow>
                  ) : !settings || settings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                        لا توجد إعدادات حتى الآن
                      </TableCell>
                    </TableRow>
                  ) : (
                    settings.map((setting) => (
                      <TableRow key={setting.id}>
                        <TableCell className="font-medium">{setting.setting_key}</TableCell>
                        <TableCell>{setting.setting_value}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {setting.description || '—'}
                        </TableCell>
                        <TableCell className="text-left">
                          <Button variant="outline" size="sm" onClick={() => handleEdit(setting.id)}>
                            تعديل
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
