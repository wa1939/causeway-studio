import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Types
export interface PointRule {
  id: string;
  action_slug: string;
  display_name: string;
  display_name_ar: string;
  points_value: number;
  is_dynamic: boolean;
  description: string | null;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PointTransaction {
  id: string;
  member_id: string;
  action_slug: string;
  points_awarded: number;
  reason: string;
  reference_id: string | null;
  reference_type: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  created_by: string | null;
}

export interface Certificate {
  id: string;
  member_id: string;
  certificate_name: string;
  issuing_organization: string | null;
  certificate_url: string;
  issue_date: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  points_awarded: number;
  created_at: string;
  updated_at: string;
}

export interface CheckinLog {
  id: string;
  member_id: string;
  counterpart: string;
  checkin_date: string;
  checkin_type: 'online' | 'in_person' | 'message';
  proof_url: string | null;
  notes: string | null;
  points_awarded: number;
  created_at: string;
}

export interface Category {
  id: string;
  name_ar: string;
  name_en: string;
  icon: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  member_id: string | null;
  title: string;
  description: string | null;
  requirements: string | null;
  category: string;
  estimated_hours: number;
  deadline: string | null;
  start_date: string | null;
  status: 'available' | 'claimed' | 'in_progress' | 'submitted' | 'approved' | 'rejected' | 'cancelled';
  assigned_by: string | null;
  pending_task_lead_email: string | null;
  claimed_at: string | null;
  submitted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  support_document_url: string | null;
  task_lead_rating: number | null;
  rating_notes: string | null;
  points_awarded: number;
  max_members: number;
  challenges: string | null;
  lessons_learned: string | null;
  escalation_level: string | null;
  created_at: string;
  updated_at: string;
}

// =============== POINT RULES ===============

export function usePointRules() {
  return useQuery({
    queryKey: ['point-rules'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('point_rules')
        .select('*')
        .order('category', { ascending: true })
        .order('display_name', { ascending: true });

      if (error) throw error;
      return data as PointRule[];
    },
  });
}

export function useUpdatePointRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, points_value }: { id: string; points_value: number }) => {
      const { data, error } = await supabase
        .from('point_rules')
        .update({ points_value })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['point-rules'] });
    },
  });
}

// =============== POINT TRANSACTIONS ===============

export function usePointTransactions(memberId?: string) {
  return useQuery({
    queryKey: ['point-transactions', memberId || 'all'],
    queryFn: async () => {
      let query = supabase
        .from('point_transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (memberId) {
        query = query.eq('member_id', memberId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PointTransaction[];
    },
  });
}

export function useMemberPoints(memberId: string | null) {
  return useQuery({
    queryKey: ['member-points', memberId],
    queryFn: async () => {
      if (!memberId) return 0;

      const { data, error } = await supabase.rpc('get_member_points', {
        _member_id: memberId,
      });

      if (error) throw error;
      return data as number;
    },
    enabled: !!memberId,
  });
}

export function useAwardPoints() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      member_id,
      action_slug,
      reason,
      reference_id,
      reference_type,
      override_points,
      metadata,
    }: {
      member_id: string;
      action_slug: string;
      reason: string;
      reference_id?: string;
      reference_type?: string;
      override_points?: number;
      metadata?: Record<string, unknown>;
    }) => {
      const { data, error } = await supabase.rpc('award_points', {
        _member_id: member_id,
        _action_slug: action_slug,
        _reason: reason,
        _reference_id: reference_id || null,
        _reference_type: reference_type || null,
        _override_points: override_points || null,
        _metadata: (metadata || {}) as unknown as Record<string, never>,
      });

      if (error) throw error;
      return data as number;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['point-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['member-points', variables.member_id] });
    },
  });
}

// =============== CERTIFICATES ===============

export function useCertificates(memberId?: string) {
  return useQuery({
    queryKey: ['certificates', memberId || 'all'],
    queryFn: async () => {
      let query = supabase
        .from('certificates')
        .select('*')
        .order('created_at', { ascending: false });

      if (memberId) {
        query = query.eq('member_id', memberId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Certificate[];
    },
  });
}

export function useSubmitCertificate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (certificate: {
      member_id: string;
      certificate_name: string;
      issuing_organization?: string;
      certificate_url: string;
      issue_date?: string;
    }) => {
      const { data, error } = await supabase
        .from('certificates')
        .insert(certificate)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
      queryClient.invalidateQueries({ queryKey: ['certificates', data.member_id] });
    },
  });
}

export function useApproveCertificate() {
  const queryClient = useQueryClient();
  const awardPoints = useAwardPoints();

  return useMutation({
    mutationFn: async ({ id, approved_by }: { id: string; approved_by: string }) => {
      // First get the certificate and points value
      const { data: certificate, error: certError } = await supabase
        .from('certificates')
        .select('*')
        .eq('id', id)
        .single();

      if (certError) throw certError;

      const { data: rule, error: ruleError } = await supabase
        .from('point_rules')
        .select('points_value')
        .eq('action_slug', 'certificate_approved')
        .eq('is_active', true)
        .single();

      if (ruleError) throw ruleError;

      // Update certificate status
      const { data, error } = await supabase
        .from('certificates')
        .update({
          status: 'approved',
          approved_by,
          approved_at: new Date().toISOString(),
          points_awarded: rule.points_value,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      // Award points
      await awardPoints.mutateAsync({
        member_id: certificate.member_id,
        action_slug: 'certificate_approved',
        reason: `اعتماد شهادة: ${certificate.certificate_name}`,
        reference_id: id,
        reference_type: 'certificate',
      });

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
    },
  });
}

export function useRejectCertificate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, rejection_reason }: { id: string; rejection_reason: string }) => {
      const { data, error } = await supabase
        .from('certificates')
        .update({
          status: 'rejected',
          rejection_reason,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificates'] });
    },
  });
}

// =============== CHECKIN LOGS ===============

export function useCheckinLogs(memberId?: string) {
  return useQuery({
    queryKey: ['checkin-logs', memberId || 'all'],
    queryFn: async () => {
      let query = supabase
        .from('checkin_logs')
        .select('*')
        .order('checkin_date', { ascending: false });

      if (memberId) {
        query = query.eq('member_id', memberId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as CheckinLog[];
    },
  });
}

export function useLogCheckin() {
  const queryClient = useQueryClient();
  const awardPoints = useAwardPoints();

  return useMutation({
    mutationFn: async (checkin: {
      member_id: string;
      counterpart: string;
      checkin_date: string;
      checkin_type: 'online' | 'in_person' | 'message';
      proof_url?: string;
      notes?: string;
    }) => {
      // Get points value for checkin
      const { data: rule, error: ruleError } = await supabase
        .from('point_rules')
        .select('points_value')
        .eq('action_slug', 'checkin_attended')
        .eq('is_active', true)
        .single();

      if (ruleError) throw ruleError;

      // Insert checkin log
      const { data, error } = await supabase
        .from('checkin_logs')
        .insert({
          ...checkin,
          points_awarded: rule.points_value,
        })
        .select()
        .single();

      if (error) throw error;

      // Award points immediately
      await awardPoints.mutateAsync({
        member_id: checkin.member_id,
        action_slug: 'checkin_attended',
        reason: `حضور متابعة في ${checkin.counterpart}`,
        reference_id: data.id,
        reference_type: 'checkin',
      });

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['checkin-logs'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-logs', data.member_id] });
    },
  });
}

// =============== TASK CATEGORIES ===============

export function useCategories() {
  return useQuery({
    queryKey: ['task-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('task_categories')
        .select('*')
        .order('name_ar', { ascending: true });

      if (error) throw error;
      return data as Category[];
    },
  });
}

// =============== GIG TASKS (TASK POOL) ===============

// Get available tasks (task pool for members)
export function useAvailableTasks(category?: string) {
  return useQuery({
    queryKey: ['available-tasks', category || 'all'],
    queryFn: async () => {
      let query = supabase
        .from('tasks')
        .select('*')
        .eq('status', 'available')
        .is('member_id', null)
        .order('created_at', { ascending: false });

      if (category && category !== 'all') {
        query = query.eq('category', category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Task[];
    },
  });
}

// Get member's claimed/own tasks
export function useMyTasks(memberId?: string) {
  return useQuery({
    queryKey: ['my-tasks', memberId],
    queryFn: async () => {
      if (!memberId) return [];

      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('member_id', memberId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Task[];
    },
    enabled: !!memberId,
  });
}

// Get all tasks (for admin)
export function useTasks(memberId?: string) {
  return useQuery({
    queryKey: ['task-tasks', memberId || 'all'],
    queryFn: async () => {
      let query = supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });

      if (memberId) {
        query = query.eq('member_id', memberId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Task[];
    },
  });
}

// Claim a task from the pool
export function useClaimTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, memberId }: { taskId: string; memberId: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          member_id: memberId,
          status: 'claimed',
          claimed_at: new Date().toISOString(),
        })
        .eq('id', taskId)
        .eq('status', 'available')
        .is('member_id', null)
        .select()
        .single();

      if (error) throw error;

      // Fire-and-forget notification to task_lead
      supabase.functions.invoke('task-status-notification', {
        body: { task_id: taskId, event: 'claimed' },
      }).catch(console.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
    },
  });
}

// Start working on a claimed task
export function useStartTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ status: 'in_progress' })
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;

      // Fire-and-forget notification to task_lead
      supabase.functions.invoke('task-status-notification', {
        body: { task_id: taskId, event: 'in_progress' },
      }).catch(console.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
    },
  });
}

// Admin creates a new task in the pool
export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (task: {
      title: string;
      description?: string;
      requirements?: string;
      challenges?: string;
      category: string;
      estimated_hours: number;
      deadline?: string;
      start_date?: string;
      assigned_by?: string;
    }) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          ...task,
          status: 'available',
          member_id: null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
    },
  });
}

export function useSubmitTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, supportDocumentUrl }: { taskId: string; supportDocumentUrl?: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: 'submitted',
          submitted_at: new Date().toISOString(),
          support_document_url: supportDocumentUrl || null,
        })
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;

      // Fire-and-forget notification to task_lead
      supabase.functions.invoke('task-status-notification', {
        body: { task_id: taskId, event: 'submitted' },
      }).catch(console.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
    },
  });
}

export function useApproveTask() {
  const queryClient = useQueryClient();
  const awardPoints = useAwardPoints();

  return useMutation({
    mutationFn: async ({
      taskId,
      approved_by,
      points_per_hour,
      task_lead_rating,
      rating_notes,
      lessons_learned,
    }: {
      taskId: string;
      approved_by: string;
      points_per_hour: number;
      task_lead_rating?: number;
      rating_notes?: string;
      lessons_learned?: string;
    }) => {
      // Get the task
      const { data: task, error: taskError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .single();

      if (taskError) throw taskError;

      if (!task.member_id) {
        throw new Error('لا يمكن اعتماد مهمة غير مخصصة لمشارك');
      }

      // Calculate points: estimated_hours * points_per_hour
      const calculatedPoints = Math.round(Number(task.estimated_hours) * points_per_hour);

      // Update task with rating (hidden from member)
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: 'approved',
          approved_by,
          approved_at: new Date().toISOString(),
          points_awarded: calculatedPoints,
          task_lead_rating: task_lead_rating || null,
          rating_notes: rating_notes || null,
          lessons_learned: lessons_learned || null,
        } as any)
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;

      // Award points
      await awardPoints.mutateAsync({
        member_id: task.member_id,
        action_slug: 'task_completed',
        reason: `إنجاز مهمة: ${task.title}`,
        reference_id: taskId,
        reference_type: 'task',
        override_points: calculatedPoints,
        metadata: {
          estimated_hours: task.estimated_hours,
          points_per_hour,
          task_lead_rating,
        },
      });

      // Fire-and-forget notification to member
      supabase.functions.invoke('task-status-notification', {
        body: { task_id: taskId, event: 'approved' },
      }).catch(console.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
    },
  });
}

export function useRejectTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, rejection_reason }: { taskId: string; rejection_reason: string }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: 'rejected',
          rejection_reason,
        })
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;

      // Fire-and-forget notification to member
      supabase.functions.invoke('task-status-notification', {
        body: { task_id: taskId, event: 'rejected' },
      }).catch(console.error);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
    },
  });
}

// =============== TASK MANAGEMENT (TaskLead/Admin) ===============

// Update a task (admin can update any task, task_lead only available)
export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (task: {
      id: string;
      title?: string;
      description?: string;
      requirements?: string;
      challenges?: string;
      escalation_level?: string;
      lessons_learned?: string;
      category?: string;
      estimated_hours?: number;
      deadline?: string | null;
      start_date?: string | null;
      assigned_by?: string | null;
    }) => {
      const { id, ...updates } = task;
      const { data, error } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks-view'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
    },
  });
}

// Assign task_lead to task (admin only)
export function useAssignTaskLeadToTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, taskLeadId }: { taskId: string; taskLeadId: string | null }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({ assigned_by: taskLeadId })
        .eq('id', taskId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks-view'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
    },
  });
}

// Delete a task (admin can delete any, task_lead only available)
export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks-view'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
    },
  });
}

// Cancel a task (return claimed/in_progress to available)
export function useCancelTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: 'available',
          member_id: null,
          claimed_at: null,
        })
        .eq('id', taskId)
        .in('status', ['claimed', 'in_progress'])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
    },
  });
}

// =============== MEMBER WITHDRAW FROM TASK ===============

// Withdraw from a task (member)
export function useWithdrawFromTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: 'available',
          member_id: null,
          claimed_at: null,
        })
        .eq('id', taskId)
        .in('status', ['claimed', 'in_progress'])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['available-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task-tasks'] });
    },
  });
}

// =============== ENTREPRENEURSHIP TRACK BONUS ===============

export function useAwardChallengesBonus() {
  const awardPoints = useAwardPoints();

  return useMutation({
    mutationFn: async (memberId: string) => {
      // Check if bonus already awarded
      const { data: existing } = await supabase
        .from('point_transactions')
        .select('id')
        .eq('member_id', memberId)
        .eq('action_slug', 'challenges_track_entry')
        .maybeSingle();

      if (existing) {
        throw new Error('تم منح مكافأة تحديات لهذا العضو مسبقاً');
      }

      // Award the bonus
      return awardPoints.mutateAsync({
        member_id: memberId,
        action_slug: 'challenges_track_entry',
        reason: 'مكافأة الانضمام لمسار تحديات للريادة',
        reference_type: 'track_entry',
      });
    },
  });
}

// =============== MONTHLY RESET ===============

export interface PointsResetLog {
  id: string;
  reset_at: string;
  reset_by: string;
  period_month: string;
  total_transactions_archived: number;
  total_points_archived: number;
  notes: string | null;
}

export function usePointsResetLog() {
  return useQuery({
    queryKey: ['points-reset-log'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('points_reset_log')
        .select('*')
        .order('reset_at', { ascending: false });

      if (error) throw error;
      return data as PointsResetLog[];
    },
  });
}

export function useResetMonthlyPoints() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, notes }: { userId: string; notes?: string }) => {
      // Get current month
      const currentMonth = new Date().toISOString().slice(0, 7) + '-01';

      // Get stats before reset
      const { data: stats, error: statsError } = await supabase
        .from('point_transactions')
        .select('id, points_awarded');

      if (statsError) throw statsError;

      const totalTransactions = stats?.length || 0;
      const totalPoints = stats?.reduce((sum, t) => sum + t.points_awarded, 0) || 0;

      // Log the reset
      const { error: logError } = await supabase.from('points_reset_log').insert({
        reset_by: userId,
        period_month: currentMonth,
        total_transactions_archived: totalTransactions,
        total_points_archived: totalPoints,
        notes: notes || null,
      });

      if (logError) throw logError;

      // Delete all transactions (reset)
      const { error: deleteError } = await supabase
        .from('point_transactions')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

      if (deleteError) throw deleteError;

      return { totalTransactions, totalPoints };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['point-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['member-points'] });
      queryClient.invalidateQueries({ queryKey: ['points-reset-log'] });
    },
  });
}
