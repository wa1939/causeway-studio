import { useState } from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useMembers } from '@/hooks/useMembers';
import { useAddCostEntry, useCostLedger } from '@/hooks/useCosts';
import { useCostSummary } from '@/hooks/useMembers';
import { toast } from 'sonner';
import { DollarSign, Plus } from 'lucide-react';

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('ar-SA') : '—';

export default function CostsPage() {
  const { data: members } = useMembers();
  const { data: ledger, isLoading } = useCostLedger();
  const { data: summary } = useCostSummary();
  const addCostEntry = useAddCostEntry();

  const [form, setForm] = useState({
    member_id: '',
    cost_type: 'committed' as 'committed' | 'activated',
    category: '',
    amount: '',
    incurred_at: '',
    description: '',
  });

  const handleSubmit = async () => {
    if (!form.member_id || !form.category || !form.amount) {
      toast.error('الرجاء تعبئة العضو، المبلغ والتصنيف');
      return;
    }

    try {
      await addCostEntry.mutateAsync({
        member_id: form.member_id,
        cost_type: form.cost_type,
        category: form.category,
        amount: parseFloat(form.amount),
        incurred_at: form.incurred_at || null,
        description: form.description || null,
        currency: 'SAR',
      });

      setForm({
        member_id: '',
        cost_type: 'committed',
        category: '',
        amount: '',
        incurred_at: '',
        description: '',
      });
      toast.success('تم إضافة التكلفة');
    } catch (error: any) {
      toast.error(error.message || 'تعذر إضافة التكلفة');
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">التكاليف</h1>
            <p className="text-muted-foreground">متابعة الالتزامات والمصروفات لكل عضو</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="md:col-span-2">
            <CardHeader className="flex items-center justify-between">
              <CardTitle>ملخص سريع</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <SummaryBox
                label="المرصودة (Committed)"
                value={summary?.committed ?? 0}
                accent="bg-muted"
              />
              <SummaryBox
                label="المفعلة (Activated)"
                value={summary?.activated ?? 0}
                accent="bg-muted"
              />
              <SummaryBox
                label="الإجمالي"
                value={summary?.total ?? 0}
                accent="bg-primary/10"
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>إضافة تكلفة</CardTitle>
              <Plus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Select
                value={form.member_id}
                onValueChange={(val) => setForm((prev) => ({ ...prev, member_id: val }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر العضو" />
                </SelectTrigger>
                <SelectContent>
                  {(members || []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name_ar} ({p.member_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={form.cost_type}
                  onValueChange={(val) =>
                    setForm((prev) => ({ ...prev, cost_type: val as 'committed' | 'activated' }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="النوع" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="committed">مرصودة</SelectItem>
                    <SelectItem value="activated">مفعلة</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="التصنيف"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  placeholder="المبلغ"
                  value={form.amount}
                  onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                />
                <Input
                  type="date"
                  value={form.incurred_at}
                  onChange={(e) => setForm((prev) => ({ ...prev, incurred_at: e.target.value }))}
                />
              </div>

              <Textarea
                placeholder="ملاحظات"
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={2}
              />

              <Button className="w-full" onClick={handleSubmit}>
                <Plus className="ml-2 h-4 w-4" />
                إضافة
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              سجل التكاليف
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>العضو</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>التصنيف</TableHead>
                  <TableHead>المبلغ</TableHead>
                  <TableHead>التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                      جاري التحميل...
                    </TableCell>
                  </TableRow>
                ) : !ledger || ledger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                      لا يوجد بيانات
                    </TableCell>
                  </TableRow>
                ) : (
                  ledger.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium">
                          {row.members?.name_ar || '—'}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {row.members?.member_code} {row.members?.entity && `• ${row.members.entity}`}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {row.cost_type === 'committed' ? 'مرصودة' : 'مفعلة'}
                        </Badge>
                      </TableCell>
                      <TableCell>{row.category}</TableCell>
                      <TableCell>{row.amount} ر.س</TableCell>
                      <TableCell>{formatDate(row.incurred_at)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

function SummaryBox({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className={`rounded-lg border p-4 ${accent || ''}`}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold mt-1">{value.toLocaleString('ar-SA')} ر.س</p>
    </div>
  );
}
