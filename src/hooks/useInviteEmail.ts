import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface InviteResult {
  success: string[];
  failed: { id: string; error: string }[];
}

export function useSendMemberInvites() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberIds: string[]): Promise<InviteResult> => {
      const { data, error } = await supabase.functions.invoke('send-invite', {
        body: {
          type: 'member',
          ids: memberIds,
          siteUrl: 'https://your-domain.com',
        },
      });

      if (error) throw error;
      return data as InviteResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      if (data.success.length > 0) {
        toast.success(`تم إرسال ${data.success.length} دعوة بنجاح`);
      }
      if (data.failed.length > 0) {
        toast.error(`فشل إرسال ${data.failed.length} دعوة`);
      }
    },
    onError: (error: any) => {
      console.error('Invite error:', error);
      toast.error('فشل إرسال الدعوات');
    },
  });
}

export function useSendTaskLeadInvites() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (invitationIds: string[]): Promise<InviteResult> => {
      const { data, error } = await supabase.functions.invoke('send-invite', {
        body: {
          type: 'task_lead',
          invitationIds,
          siteUrl: 'https://your-domain.com',
        },
      });

      if (error) throw error;
      return data as InviteResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['task_lead-invitations'] });
      if (data.success.length > 0) {
        toast.success(`تم إرسال ${data.success.length} دعوة بنجاح`);
      }
      if (data.failed.length > 0) {
        toast.error(`فشل إرسال ${data.failed.length} دعوة`);
      }
    },
    onError: (error: any) => {
      console.error('TaskLead invite error:', error);
      toast.error('فشل إرسال الدعوات');
    },
  });
}

export function useResendConfirmation() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: 'https://your-domain.com',
        },
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('تم إرسال رابط التأكيد');
    },
    onError: (error: any) => {
      console.error('Resend error:', error);
      toast.error('فشل إرسال رابط التأكيد');
    },
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.functions.invoke('reset-password', {
        body: {
          email,
          redirectTo: `${window.location.origin}/reset-password`,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success('تم إرسال رابط إعادة تعيين كلمة المرور');
    },
    onError: (error: any) => {
      console.error('Reset password error:', error);
      toast.error('فشل إرسال رابط إعادة تعيين كلمة المرور');
    },
  });
}
