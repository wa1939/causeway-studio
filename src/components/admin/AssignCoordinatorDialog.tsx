import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useCoordinatorUsers, useAssignCoordinators } from '@/hooks/useCoordinators';
import { Loader2, Users } from 'lucide-react';

interface AssignCoordinatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: {
    id: string;
    name: string;
    currentAdminIds?: string[];
    currentPrimary?: string | null;
  } | null;
}

export function AssignCoordinatorDialog({
  open,
  onOpenChange,
  member,
}: AssignCoordinatorDialogProps) {
  const { data: adminUsers, isLoading } = useCoordinatorUsers();
  const assignMutation = useAssignCoordinators();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [primaryAdmin, setPrimaryAdmin] = useState<string>('');

  useEffect(() => {
    if (member) {
      setSelectedIds(member.currentAdminIds || []);
      setPrimaryAdmin(member.currentPrimary || '');
    }
  }, [member]);

  const handleToggle = (userId: string) => {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
    // If removing the primary admin, clear primary
    if (primaryAdmin === userId && selectedIds.includes(userId)) {
      setPrimaryAdmin('');
    }
  };

  const handleSubmit = async () => {
    if (!member) return;

    try {
      await assignMutation.mutateAsync({
        memberId: member.id,
        coordinatorIds: selectedIds,
        primaryCoordinator: primaryAdmin || null,
      });
      toast.success('تم تحديث مسؤولي الحساب');
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error('فشل تحديث مسؤولي الحساب');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            تعيين مسؤولي الحساب
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            العضو: <span className="font-medium text-foreground">{member?.name}</span>
          </p>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>اختر مسؤولي الحساب</Label>
                <div className="max-h-48 overflow-auto rounded-md border p-3 space-y-2">
                  {adminUsers?.map((admin) => (
                    <div
                      key={admin.user_id}
                      className="flex items-center justify-between py-2"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Checkbox
                          id={admin.user_id}
                          checked={selectedIds.includes(admin.user_id)}
                          onCheckedChange={() => handleToggle(admin.user_id)}
                        />
                        <label
                          htmlFor={admin.user_id}
                          className="text-sm cursor-pointer flex-1 min-w-0"
                        >
                          <div className="font-medium truncate">
                            {admin.name_ar || admin.name_en || admin.email}
                          </div>
                          {(admin.name_ar || admin.name_en) && (
                            <div className="text-xs text-muted-foreground truncate">
                              {admin.email}
                            </div>
                          )}
                        </label>
                      </div>
                      <Badge variant="secondary" className="text-xs shrink-0 mr-2">
                        {admin.role === 'admin' ? 'مسؤول' : 'مسؤول حساب'}
                      </Badge>
                    </div>
                  ))}
                  {(!adminUsers || adminUsers.length === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      لا يوجد مسؤولون متاحون
                    </p>
                  )}
                </div>
              </div>

              {selectedIds.length > 0 && (
                <div className="space-y-2">
                  <Label>المسؤول الأساسي (اختياري)</Label>
                  <Select value={primaryAdmin || 'none'} onValueChange={(val) => setPrimaryAdmin(val === 'none' ? '' : val)}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر المسؤول الأساسي" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">بدون مسؤول أساسي</SelectItem>
                      {selectedIds.map((id) => {
                        const admin = adminUsers?.find((a) => a.user_id === id);
                        const displayName = admin?.name_ar || admin?.name_en || admin?.email || id.substring(0, 8) + '...';
                        return (
                          <SelectItem key={id} value={id}>
                            {displayName}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button onClick={handleSubmit} disabled={assignMutation.isPending}>
            {assignMutation.isPending ? 'جاري الحفظ...' : 'حفظ'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
