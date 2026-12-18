import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Mail, Plus, Save, X } from 'lucide-react';

export function NotifyEmailsTaskLead() {
  const [emails, setEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'status_change_notify_emails')
        .single();
      if (data?.setting_value) {
        setEmails(data.setting_value.split(',').map((e: string) => e.trim()).filter(Boolean));
      }
    })();
  }, []);

  const handleAdd = () => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error('أدخل بريد إلكتروني صحيح');
      return;
    }
    if (emails.includes(trimmed)) {
      toast.error('هذا البريد مضاف مسبقاً');
      return;
    }
    setEmails((prev) => [...prev, trimmed]);
    setNewEmail('');
    setDirty(true);
  };

  const handleRemove = (email: string) => {
    setEmails((prev) => prev.filter((e) => e !== email));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await supabase
        .from('app_settings')
        .upsert(
          { setting_key: 'status_change_notify_emails', setting_value: emails.join(',') },
          { onConflict: 'setting_key' }
        );
      toast.success('تم حفظ قائمة البريد الإلكتروني');
      setDirty(false);
    } catch {
      toast.error('تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5" />
          إشعارات تغيير حالة الأعضاء
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          سيتم إرسال إشعار بالبريد الإلكتروني لهذه العناوين عند تغيير حالة أي عضو (إكمال البرنامج / انسحاب)
        </p>

        <div className="flex flex-wrap gap-2">
          {emails.map((email) => (
            <Badge key={email} variant="secondary" className="gap-1 py-1.5 px-3 text-sm">
              {email}
              <button onClick={() => handleRemove(email)} className="mr-1 hover:text-destructive">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          {emails.length === 0 && (
            <span className="text-sm text-muted-foreground">لا توجد عناوين بريد — أضف عنوان أدناه</span>
          )}
        </div>

        <div className="flex gap-2">
          <Input
            placeholder="أضف بريد إلكتروني"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            dir="ltr"
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
          <Button variant="outline" onClick={handleAdd}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {dirty && (
          <Button onClick={handleSave} disabled={saving}>
            <Save className="ml-2 h-4 w-4" />
            {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
