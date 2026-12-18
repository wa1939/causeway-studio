import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateMember, useCreateInvitation } from '@/hooks/useMembers';
import { toast } from 'sonner';

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddMemberDialog({ open, onOpenChange }: AddMemberDialogProps) {
  const createMember = useCreateMember();
  const createInvitation = useCreateInvitation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    member_code: '', name_ar: '', name_en: '', email: '', phone: '', entity: '', category: '', location: '', experience_level: 'beginner',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const member = await createMember.mutateAsync({
        member_code: formData.member_code,
        name_ar: formData.name_ar,
        name_en: formData.name_en || null,
        email: formData.email || `pending-${formData.member_code}@placeholder.local`,
        phone: formData.phone || null,
        entity: formData.entity || null,
        category: formData.category || null,
        location: formData.location || null,
        experience_level: formData.experience_level,
        status: 'invited',
      } as any);
      if (member?.id && formData.email) {
        await createInvitation.mutateAsync(member.id);
        toast.success('تمت إضافة العضو وإنشاء الدعوة');
      } else {
        toast.success('تمت إضافة العضو');
      }
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || 'تعذر إضافة العضو');
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (id: keyof typeof formData, label: string, props: Record<string, string | boolean> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={formData[id]} {...props} onChange={(e) => setFormData((prev) => ({ ...prev, [id]: e.target.value }))} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>إضافة عضو</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {field('member_code', 'رقم العضو *', { required: true, placeholder: 'M-010' })}
            {field('email', 'البريد الإلكتروني', { type: 'email', placeholder: 'name@example.org' })}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {field('name_ar', 'الاسم بالعربية *', { required: true })}
            {field('name_en', 'الاسم بالإنجليزية')}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {field('phone', 'رقم الجوال')}
            {field('entity', 'المجموعة')}
          </div>
          <div className="grid grid-cols-3 gap-4">
            {field('category', 'مجال الاهتمام', { placeholder: 'design' })}
            {field('location', 'المدينة')}
            <div className="space-y-2">
              <Label htmlFor="experience_level">المستوى</Label>
              <select id="experience_level" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={formData.experience_level} onChange={(e) => setFormData((prev) => ({ ...prev, experience_level: e.target.value }))}>
                <option value="beginner">مبتدئ</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">متقدم</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إلغاء</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'جاري الإضافة...' : 'إضافة'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
