import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useMembers, useBulkCreateMembers, useBulkUpdateMembers, useCreateInvitation } from '@/hooks/useMembers';
import { parseExcelFile, validateImportData, downloadImportTemplate, TRACK_KEYS } from '@/lib/excel';
import type { ImportValidation, ImportedMember } from '@/lib/excel';
import { TRACK_LABELS } from '@/types/auth';
import { toast } from 'sonner';
import { Upload, FileSpreadsheet, AlertCircle, AlertTriangle, CheckCircle, Download, RefreshCw } from 'lucide-react';

interface ImportMembersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ImportStep = 'upload' | 'preview' | 'importing' | 'complete';

const COLUMNS: { key: keyof ImportedMember; label: string }[] = [
  { key: 'member_code', label: 'رقم العضو' }, { key: 'name_ar', label: 'الاسم' }, { key: 'email', label: 'البريد' },
  { key: 'entity', label: 'المجموعة' }, { key: 'category', label: 'مجال الاهتمام' },
];

export function ImportMembersDialog({ open, onOpenChange }: ImportMembersDialogProps) {
  const { data: existingMembers } = useMembers();
  const bulkCreate = useBulkCreateMembers();
  const bulkUpdate = useBulkUpdateMembers();
  const createInvitation = useCreateInvitation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<ImportStep>('upload');
  const [validation, setValidation] = useState<ImportValidation | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [updatedCount, setUpdatedCount] = useState(0);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await parseExcelFile(file);
      if (data.length === 0) { toast.error('الملف فارغ'); return; }
      const result = validateImportData(data, existingMembers?.map((m) => m.email.toLowerCase()) ?? [], existingMembers?.map((m) => m.member_code) ?? []);
      setValidation(result);
      setStep('preview');
    } catch (error: any) {
      toast.error(error.message || 'فشل قراءة الملف');
    }
  };

  const handleImport = async () => {
    if (!validation || (validation.valid.length === 0 && validation.updates.length === 0)) return;
    setIsImporting(true);
    setStep('importing');
    try {
      let newMembers: any[] = [];
      let updatedMembers: any[] = [];
      if (validation.valid.length > 0) {
        newMembers = await bulkCreate.mutateAsync(validation.valid.map((m) => ({
          member_code: m.member_code, name_ar: m.name_ar, name_en: m.name_en,
          email: m.email || `pending-${m.member_code}@placeholder.local`, phone: m.phone, entity: m.entity, category: m.category,
          location: m.location, experience_level: m.experience_level, status: 'invited' as const, tracks: m.tracks, coordinator_email: m.coordinator_email,
        })) as any);
      }
      if (validation.updates.length > 0) {
        updatedMembers = await bulkUpdate.mutateAsync(validation.updates.map((m) => ({
          member_code: m.member_code, name_ar: m.name_ar, name_en: m.name_en, email: m.email, phone: m.phone, entity: m.entity, category: m.category,
          location: m.location, experience_level: m.experience_level, tracks: m.tracks, coordinator_email: m.coordinator_email,
        })) as any);
      }
      let invited = 0;
      for (const member of newMembers) {
        if (!member.email || member.email.includes('@placeholder.local')) continue;
        try { await createInvitation.mutateAsync(member.id); invited++; } catch { /* invitation is non-blocking */ }
      }
      setImportedCount(newMembers.length);
      setUpdatedCount(updatedMembers.length);
      setStep('complete');
      const parts = [newMembers.length && `إضافة ${newMembers.length} عضو`, invited && `إنشاء ${invited} دعوة`, updatedMembers.length && `تحديث ${updatedMembers.length} عضو`].filter(Boolean);
      toast.success(`تم ${parts.join(' و ') || 'الاستيراد'} بنجاح`);
    } catch (error: any) {
      toast.error(error.message || 'فشل الاستيراد');
      setStep('preview');
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    setStep('upload'); setValidation(null); setImportedCount(0); setUpdatedCount(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onOpenChange(false);
  };

  const totalToProcess = (validation?.valid.length || 0) + (validation?.updates.length || 0);

  const previewTable = (rows: ImportedMember[], emptyText: string) => rows.length === 0 ? (
    <p className="text-sm text-muted-foreground">{emptyText}</p>
  ) : (
    <div className="max-h-56 overflow-auto rounded-md border">
      <Table>
        <TableHeader><TableRow>{COLUMNS.map((c) => <TableHead key={c.key}>{c.label}</TableHead>)}<TableHead>المسارات</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {COLUMNS.map((c) => <TableCell key={c.key} className="text-xs">{String(r[c.key] ?? '—') || '—'}</TableCell>)}
              <TableCell className="text-xs">{TRACK_KEYS.filter((k) => r.tracks?.[k]).map((k) => TRACK_LABELS[k].ar).join('، ') || '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="sm:max-w-[760px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-primary" /> استيراد أعضاء من Excel</DialogTitle>
          <DialogDescription>حمّل القالب، عبّئ الصفوف، ثم ارفع الملف لمراجعة البيانات قبل حفظها.</DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div><p className="text-sm font-medium">قالب الاستيراد</p><p className="text-xs text-muted-foreground">الأعمدة: رقم العضو · الاسم بالعربية · الاسم بالإنجليزية · البريد · الجوال · المجموعة · مجال الاهتمام · المدينة · المستوى · بريد المنسّق · ملاحظات · أعمدة المسارات (YES/NO)</p></div>
              <Button variant="outline" size="sm" onClick={downloadImportTemplate}><Download className="h-4 w-4 ml-2" /> تحميل القالب</Button>
            </div>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center hover:bg-accent">
              <Upload className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm font-medium">اسحب الملف هنا أو اضغط للاختيار</span>
              <span className="text-xs text-muted-foreground">يدعم Excel (.xlsx, .xls, .xlsb)</span>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.xlsb" onChange={handleFileSelect} className="hidden" />
            </label>
          </div>
        )}

        {step === 'preview' && validation && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">جديد: {validation.valid.length}</Badge>
              <Badge variant="outline">تحديث: {validation.updates.length}</Badge>
              <Badge variant={validation.errors.length ? 'destructive' : 'outline'}>أخطاء: {validation.errors.length}</Badge>
              <Badge variant="outline">تنبيهات: {validation.warnings.length}</Badge>
            </div>
            {validation.errors.length > 0 && (
              <div><h4 className="mb-2 flex items-center gap-2 font-semibold text-destructive"><AlertCircle className="h-4 w-4" /> أخطاء تمنع الحفظ</h4>
                <ul className="space-y-1 text-sm">{validation.errors.map((e, i) => <li key={i}>صف {e.row}: {e.message}</li>)}</ul></div>
            )}
            {validation.warnings.length > 0 && (
              <div><h4 className="mb-2 flex items-center gap-2 font-semibold text-warning"><AlertTriangle className="h-4 w-4" /> تنبيهات</h4>
                <ul className="space-y-1 text-sm">{validation.warnings.map((w, i) => <li key={i}>صف {w.row}: {w.message}</li>)}</ul></div>
            )}
            <div><h4 className="mb-2 flex items-center gap-2 font-semibold"><CheckCircle className="h-4 w-4 text-success" /> أعضاء سيُضافون ({validation.valid.length})</h4>{previewTable(validation.valid, 'لا أعضاء جدد.')}</div>
            <div><h4 className="mb-2 font-semibold">أعضاء سيُحدَّثون ({validation.updates.length})</h4>{previewTable(validation.updates, 'لا تحديثات.')}</div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('upload')}>رجوع</Button>
              <Button onClick={handleImport} disabled={totalToProcess === 0}>تأكيد الاستيراد ({totalToProcess})</Button>
            </DialogFooter>
          </div>
        )}

        {step === 'importing' && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm">جاري حفظ الأعضاء وإنشاء الدعوات…</p>
          </div>
        )}

        {step === 'complete' && (
          <div className="space-y-3 py-4 text-center">
            <CheckCircle className="mx-auto h-10 w-10 text-success" />
            <p className="font-medium">تم الاستيراد</p>
            <p className="text-sm text-muted-foreground">أُضيف {importedCount} عضو وحُدِّث {updatedCount} عضو.</p>
            <Button onClick={handleClose}>تم</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
