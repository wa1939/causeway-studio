import { useState } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AddMemberDialog } from '@/components/admin/AddMemberDialog';
import { ImportMembersDialog } from '@/components/admin/ImportMembersDialog';
import { Upload, FileSpreadsheet, UserPlus, CheckCircle2 } from 'lucide-react';

export default function ImportPage() {
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">استيراد الأعضاء</h1>
            <p className="text-muted-foreground">إدارة الإدخال اليدوي أو الجماعي للأعضاء</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setAddOpen(true)}>
              <UserPlus className="ml-2 h-4 w-4" />
              إضافة يدوي
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="ml-2 h-4 w-4" />
              استيراد Excel
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                إضافة فردية
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                استخدم هذه الطريقة لإضافة عضو واحد مع إرسال رابط الدعوة مباشرة.
              </p>
              <Button className="w-full" onClick={() => setAddOpen(true)}>
                فتح نموذج الإضافة
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5" />
                استيراد جماعي
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                حمّل ملف Excel بالقالب المعتمد، سنقوم بالتحقق ثم إنشاء الدعوات تلقائياً.
              </p>
              <Button variant="outline" className="w-full" onClick={() => setImportOpen(true)}>
                فتح نافذة الاستيراد
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" />
              تذكير سريع
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3 text-sm text-muted-foreground">
            <div className="rounded-lg border p-3">
              تأكد من تفرّد البريد ورقم العضو قبل الاستيراد لتجنب الرفض.
            </div>
            <div className="rounded-lg border p-3">
              التصنيف والمسارات اختيارية لكنها تُسهل ترشيح المسار المناسب.
            </div>
            <div className="rounded-lg border p-3">
              سننشئ روابط الدعوة تلقائياً لكل من تم استيراده بنجاح.
            </div>
          </CardContent>
        </Card>
      </div>

      <AddMemberDialog open={addOpen} onOpenChange={setAddOpen} />
      <ImportMembersDialog open={importOpen} onOpenChange={setImportOpen} />
    </AdminLayout>
  );
}
