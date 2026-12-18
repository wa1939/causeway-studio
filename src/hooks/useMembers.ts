import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';

export type Member = Tables<'members'>;
export type MemberInsert = TablesInsert<'members'>;
export type MemberUpdate = TablesUpdate<'members'>;
export type Invitation = Tables<'invitations'>;
export type AdminNote = Tables<'admin_notes'>;
export type AdminNoteInsert = TablesInsert<'admin_notes'>;

// Scoped members hook - filters by coordinator_ids for account task_leads
// Pass showAll=true to bypass account task_lead scoping and see all members
export function useMembers(showAll = false) {
  const { user, isAdmin, isCoordinator } = useAuth();

  return useQuery({
    queryKey: ['members', user?.id, isAdmin, isCoordinator, showAll],
    queryFn: async () => {
      let query = supabase
        .from('members')
        .select(`
          *,
          invitations (id, token, status, sent_at, opened_at, joined_at),
          terms_acceptance (id, accepted_at, terms_version),
          track_preferences (id, track, priority, status, is_eligible)
        `)
        .order('created_at', { ascending: false });

      // If account task_lead (and not admin), filter by coordinator_ids unless showAll is true
      if (isCoordinator && !isAdmin && user && !showAll) {
        query = query.contains('coordinator_ids', [user.id]);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });
}

export function useMember(id: string | null) {
  return useQuery({
    queryKey: ['member', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('members')
        .select(`
          *,
          invitations (id, token, status, sent_at, opened_at, joined_at),
          terms_acceptance (id, accepted_at, terms_version),
          track_preferences (id, track, priority, status, is_eligible),
          cost_ledger (id, cost_type, category, amount, description, incurred_at),
          admin_notes (id, note, is_private, created_at, created_by)
        `)
        .eq('id', id)
        .order('incurred_at', { ascending: false, foreignTable: 'cost_ledger' })
        .order('created_at', { ascending: false, foreignTable: 'admin_notes' })
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export function useCreateMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (member: MemberInsert) => {
      const { data, error } = await supabase
        .from('members')
        .insert(member)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useUpdateMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: MemberUpdate & { id: string }) => {
      const { data, error } = await supabase
        .from('members')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['member', data.id] });
    },
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase
        .from('invitations')
        .insert({
          member_id: memberId,
          status: 'pending',
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
        })
        .select()
        .single();

      if (error) throw error;

      // Update member status to invited
      await supabase
        .from('members')
        .update({ status: 'invited' })
        .eq('id', memberId);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useAddAdminNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      memberId,
      note,
      isPrivate = false,
      createdBy,
    }: {
      memberId: string;
      note: string;
      isPrivate?: boolean;
      createdBy?: string;
    }) => {
      // Get current user ID if createdBy not provided
      let finalCreatedBy = createdBy;
      if (!finalCreatedBy) {
        const { data: { user } } = await supabase.auth.getUser();
        finalCreatedBy = user?.id;
      }
      if (!finalCreatedBy) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .from('admin_notes')
        .insert({
          member_id: memberId,
          note,
          is_private: isPrivate,
          created_by: finalCreatedBy,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['member', variables.memberId] });
    },
  });
}

export type TrackType = 'group_projects' | 'learning_circles' | 'mentoring' | 'workshops' | 'challenges' | 'tasks';

export interface MemberWithTracks extends MemberInsert {
  tracks?: Partial<Record<TrackType, boolean>>;
  coordinator_email?: string; // For linking during import
}

export function useBulkCreateMembers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (members: MemberWithTracks[]) => {
      // First, get task_lead invitations to lookup account task_lead user_ids by email
      const coordinatorEmails = [...new Set(
        members
          .map(p => p.coordinator_email?.toLowerCase())
          .filter(Boolean) as string[]
      )];

      const emailToUserIdMap: Record<string, string> = {};

      if (coordinatorEmails.length > 0) {
        // Lookup from task_lead_invitations (for joined account task_leads)
        const { data: taskLeadInvitations } = await supabase
          .from('task_lead_invitations')
          .select('email, id')
          .eq('status', 'joined')
          .eq('intended_role', 'coordinator')
          .in('email', coordinatorEmails);

        // We need to get user_id from user_roles by matching email
        // First get all coordinator user_ids
        const { data: coordinatorRoles } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'coordinator');

        if (coordinatorRoles && coordinatorRoles.length > 0) {
          // Use edge function to get emails for these user_ids
          const { data: session } = await supabase.auth.getSession();
          if (session?.session?.access_token) {
            const { data: usersData } = await supabase.functions.invoke('get-users-with-emails', {
              headers: { Authorization: `Bearer ${session.session.access_token}` }
            });

            const users = Array.isArray(usersData) ? usersData : usersData?.users || [];
            users.forEach((u: any) => {
              if (u.email && coordinatorEmails.includes(u.email.toLowerCase())) {
                emailToUserIdMap[u.email.toLowerCase()] = u.user_id;
              }
            });
          }
        }

        // Also check pending invitations - use invitation id as placeholder
        // (These will be updated when the account task_lead registers)
        taskLeadInvitations?.forEach(inv => {
          if (!emailToUserIdMap[inv.email.toLowerCase()]) {
            // Store as pending - we won't add to coordinator_ids until they register
            console.log(`Account task_lead ${inv.email} not yet joined`);
          }
        });
      }

      // Prepare member data with coordinator_ids or pending_coordinator_email
      const memberData = (members as any[]).map(({ tracks, coordinator_email, notes: _notes, ...p }) => {
        const coordinatorIds: string[] = [];
        let pendingEmail: string | null = null;

        if (coordinator_email) {
          const userId = emailToUserIdMap[coordinator_email.toLowerCase()];
          if (userId) {
            coordinatorIds.push(userId);
          } else {
            // Account task_lead not yet joined - store email for auto-linking later
            pendingEmail = coordinator_email.toLowerCase();
          }
        }
        return {
          ...p,
          coordinator_ids: coordinatorIds.length > 0 ? coordinatorIds : [],
          primary_coordinator: coordinatorIds[0] || null,
          pending_coordinator_email: pendingEmail,
        };
      });

      const { data, error } = await supabase
        .from('members')
        .insert(memberData)
        .select();

      if (error) throw error;

      // Now insert track preferences for each member
      const trackPreferences: { member_id: string; track: TrackType; priority: number }[] = [];

      data.forEach((member, index) => {
        const originalMember = members[index];
        if (originalMember.tracks) {
          let priority = 1;
          const trackTypes: TrackType[] = ['group_projects', 'learning_circles', 'mentoring', 'workshops', 'challenges', 'tasks'];

          trackTypes.forEach(track => {
            if (originalMember.tracks?.[track]) {
              trackPreferences.push({
                member_id: member.id,
                track,
                priority: priority++,
              });
            }
          });
        }
      });

      if (trackPreferences.length > 0) {
        const { error: trackError } = await supabase
          .from('track_preferences')
          .insert(trackPreferences as any);

        if (trackError) {
          console.error('Failed to insert track preferences:', trackError);
        }
      }


      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });
}


export function useBulkUpdateMembers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (members: MemberWithTracks[]) => {
      const results: Member[] = [];

      // Get account task_lead user_ids for linking
      const coordinatorEmails = [...new Set(
        members
          .map(p => p.coordinator_email?.toLowerCase())
          .filter(Boolean) as string[]
      )];

      const emailToUserIdMap: Record<string, string> = {};

      if (coordinatorEmails.length > 0) {
        const { data: coordinatorRoles } = await supabase
          .from('user_roles')
          .select('user_id')
          .eq('role', 'coordinator');

        if (coordinatorRoles && coordinatorRoles.length > 0) {
          const { data: session } = await supabase.auth.getSession();
          if (session?.session?.access_token) {
            const { data: usersData } = await supabase.functions.invoke('get-users-with-emails', {
              headers: { Authorization: `Bearer ${session.session.access_token}` }
            });

            const users = Array.isArray(usersData) ? usersData : usersData?.users || [];
            users.forEach((u: any) => {
              if (u.email && coordinatorEmails.includes(u.email.toLowerCase())) {
                emailToUserIdMap[u.email.toLowerCase()] = u.user_id;
              }
            });
          }
        }
      }

      for (const member of members) {
        const { tracks, coordinator_email, ...memberData } = member;

        // Determine account admin assignment
        let coordinatorUpdate: any = {};
        if (coordinator_email) {
          const userId = emailToUserIdMap[coordinator_email.toLowerCase()];
          if (userId) {
            coordinatorUpdate = {
              coordinator_ids: [userId],
              primary_coordinator: userId,
              pending_coordinator_email: null,
            };
          } else {
            coordinatorUpdate = {
              pending_coordinator_email: coordinator_email.toLowerCase(),
            };
          }
        }

        // Update member by member_code
        const { data, error } = await supabase
          .from('members')
          .update({
            name_ar: memberData.name_ar,
            name_en: memberData.name_en,
            email: memberData.email,
            phone: memberData.phone,
            entity: memberData.entity,
            category: memberData.category,
            experience_level: memberData.experience_level,
            location: memberData.location,
            ...coordinatorUpdate,
          })
          .eq('member_code', memberData.member_code!)
          .select()
          .single();

        if (error) {
          console.error('Failed to update member:', error);
          continue;
        }

        results.push(data);

        // Update track preferences if provided
        if (tracks && data) {
          // First, delete existing track preferences
          await supabase
            .from('track_preferences')
            .delete()
            .eq('member_id', data.id);

          // Then insert new ones
          const trackPreferences: { member_id: string; track: TrackType; priority: number }[] = [];
          let priority = 1;
          const trackTypes: TrackType[] = ['group_projects', 'learning_circles', 'mentoring', 'workshops', 'challenges', 'tasks'];

          trackTypes.forEach(track => {
            if (tracks[track]) {
              trackPreferences.push({
                member_id: data.id,
                track,
                priority: priority++,
              });
            }
          });

          if (trackPreferences.length > 0) {
            await supabase
              .from('track_preferences')
              .insert(trackPreferences as any);
          }
        }
      }

      return results;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

export function useDashboardStats() {
  const { user, isAdmin, isCoordinator } = useAuth();

  return useQuery({
    queryKey: ['dashboard-stats', user?.id, isAdmin, isCoordinator],
    queryFn: async () => {
      // Members by status - scoped for account task_leads
      let membersQuery = supabase
        .from('members')
        .select('id, status');

      // If account task_lead (and not admin), filter by coordinator_ids
      if (isCoordinator && !isAdmin && user) {
        membersQuery = membersQuery.contains('coordinator_ids', [user.id]);
      }

      const { data: members, error } = await membersQuery;
      if (error) throw error;

      const total = members.length;
      const invited = members.filter((p) => p.status === 'invited').length;
      const joined = members.filter((p) => ['joined', 'terms_accepted', 'profile_complete', 'active', 'completed'].includes(p.status)).length;
      const termsAccepted = members.filter((p) => ['terms_accepted', 'profile_complete', 'active', 'completed'].includes(p.status)).length;
      const profile_complete = members.filter((p) => ['profile_complete', 'active', 'completed'].includes(p.status)).length;
      const active = members.filter((p) => ['active', 'completed'].includes(p.status)).length;
      const completed = members.filter((p) => p.status === 'completed').length;
      const exempt = members.filter((p) => p.status === 'exempt').length;
      const removed = members.filter((p) => p.status === 'removed').length;

      const memberIds = members.map((p) => p.id);

      // Only show global invitation stats for admins
      let pendingInvites = 0;
      let pendingTaskLeadInvites = 0;

      if (isAdmin) {
        const { data: invitations } = await supabase.from('invitations').select('status');
        const { data: taskLeadInvites } = await supabase.from('task_lead_invitations').select('status');
        pendingInvites = (invitations || []).filter((i) => i.status === 'pending').length;
        pendingTaskLeadInvites = (taskLeadInvites || []).filter((i) => i.status === 'pending').length;
      }

      // Activity: today + 7d - scoped to member IDs
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const sevenDaysAgo = new Date(today);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      let todayLoginsQuery = supabase
        .from('activity_events')
        .select('member_id')
        .eq('event_type', 'login')
        .gte('created_at', today.toISOString());

      let weekLoginsQuery = supabase
        .from('activity_events')
        .select('member_id')
        .eq('event_type', 'login')
        .gte('created_at', sevenDaysAgo.toISOString());

      // Scope activity to assigned members
      if (memberIds.length > 0 && isCoordinator && !isAdmin) {
        todayLoginsQuery = todayLoginsQuery.in('member_id', memberIds);
        weekLoginsQuery = weekLoginsQuery.in('member_id', memberIds);
      }

      const { data: todayLogins } = await todayLoginsQuery;
      const { data: weekLogins } = await weekLoginsQuery;

      const activeToday = new Set((todayLogins || []).map((l) => l.member_id)).size;
      const engagement7d = new Set((weekLogins || []).map((l) => l.member_id)).size;
      const engagementRate7d = total > 0 ? engagement7d / total : 0;

      // Points last 7 and 30 days - scoped to member IDs
      let points7dQuery = supabase
        .from('point_transactions')
        .select('member_id, points_awarded, created_at')
        .gte('created_at', sevenDaysAgo.toISOString());

      let points30dQuery = supabase
        .from('point_transactions')
        .select('member_id, points_awarded, created_at')
        .gte('created_at', thirtyDaysAgo.toISOString());

      if (memberIds.length > 0 && isCoordinator && !isAdmin) {
        points7dQuery = points7dQuery.in('member_id', memberIds);
        points30dQuery = points30dQuery.in('member_id', memberIds);
      }

      const { data: points7d } = await points7dQuery;
      const { data: points30d } = await points30dQuery;

      const weeklyTotals = new Map<string, number>();
      points7d?.forEach((p) => {
        weeklyTotals.set(p.member_id, (weeklyTotals.get(p.member_id) || 0) + (p.points_awarded || 0));
      });
      const onTrackWeekly = Array.from(weeklyTotals.entries()).filter(([, totalPts]) => totalPts >= 300).length;

      const monthlyTotals = new Map<string, number>();
      points30d?.forEach((p) => {
        monthlyTotals.set(p.member_id, (monthlyTotals.get(p.member_id) || 0) + (p.points_awarded || 0));
      });
      const workload30d = Array.from(monthlyTotals.entries()).filter(([, totalPts]) => totalPts >= 1200).length;
      const withPoints = new Set(points30d?.map((p) => p.member_id) || []).size;

      // Tasks + certificates - scoped to member IDs
      let tasksQuery = supabase.from('tasks').select('status, member_id');
      if (memberIds.length > 0 && isCoordinator && !isAdmin) {
        tasksQuery = tasksQuery.in('member_id', memberIds);
      }

      const { data: tasks } = await tasksQuery;
      const taskSubmitted = (tasks || []).filter((t) => t.status === 'submitted').length;
      const taskInProgress = (tasks || []).filter((t) => t.status === 'claimed' || t.status === 'in_progress').length;
      const taskApproved = (tasks || []).filter((t) => t.status === 'approved').length;
      const withTasks = new Set((tasks || []).map((t) => t.member_id)).size;

      let certPendingQuery = supabase
        .from('certificates')
        .select('id', { head: true, count: 'exact' })
        .eq('status', 'pending');

      let certApprovedQuery = supabase
        .from('certificates')
        .select('id', { head: true, count: 'exact' })
        .eq('status', 'approved');

      if (memberIds.length > 0 && isCoordinator && !isAdmin) {
        certPendingQuery = certPendingQuery.in('member_id', memberIds);
        certApprovedQuery = certApprovedQuery.in('member_id', memberIds);
      }

      const { count: certPending } = await certPendingQuery;
      const { count: certApproved } = await certApprovedQuery;

      return {
        total,
        invited,
        joined,
        termsAccepted,
        profile_complete,
        active,
        completed,
        exempt,
        removed,
        pendingInvites,
        pendingTaskLeadInvites,
        activeToday,
        engagement7d,
        engagementRate7d,
        onTrackWeekly,
        workload30d,
        withPoints,
        withTasks,
        taskSubmitted,
        taskInProgress,
        taskApproved,
        certPending: certPending || 0,
        certApproved: certApproved || 0,
      };
    },
    enabled: !!user,
  });
}


export function useCostSummary() {
  const { user, isAdmin, isCoordinator } = useAuth();

  return useQuery({
    queryKey: ['cost-summary', user?.id, isAdmin, isCoordinator],
    queryFn: async () => {
      // If not logged in, return zeros
      if (!user) return { committed: 0, activated: 0, total: 0, monthActivated: 0, prevMonthActivated: 0, savings: 0 };

      // First get scoped member IDs for account task_leads
      let memberIds: string[] = [];

      if (isCoordinator && !isAdmin && user) {
        const { data: members } = await supabase
          .from('members')
          .select('id')
          .contains('coordinator_ids', [user.id]);
        memberIds = members?.map(p => p.id) || [];
      }

      let query = supabase
        .from('cost_ledger')
        .select('cost_type, amount, incurred_at, member_id');

      // Scope to assigned members for account task_leads
      if (isCoordinator && !isAdmin) {
        if (memberIds.length === 0) {
          // No assigned members => zero costs
          return { committed: 0, activated: 0, total: 0, monthActivated: 0, prevMonthActivated: 0, savings: 0 };
        }
        query = query.in('member_id', memberIds);
      }

      const { data, error } = await query;
      if (error) throw error;


      const committed = data
        .filter(c => c.cost_type === 'committed')
        .reduce((sum, c) => sum + c.amount, 0);

      const activated = data
        .filter(c => c.cost_type === 'activated')
        .reduce((sum, c) => sum + c.amount, 0);

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0);

      const monthActivated = data
        .filter(c => c.cost_type === 'activated' && c.incurred_at && new Date(c.incurred_at) >= startOfMonth)
        .reduce((sum, c) => sum + c.amount, 0);

      const prevMonthActivated = data
        .filter(c =>
          c.cost_type === 'activated' &&
          c.incurred_at &&
          new Date(c.incurred_at) >= startOfPrevMonth &&
          new Date(c.incurred_at) <= endOfPrevMonth
        )
        .reduce((sum, c) => sum + c.amount, 0);

      // Total reflects the committed program budget; activated is what has been spent so far
      const total = committed;
      const remaining = committed - activated;

      return { committed, activated, total, monthActivated, prevMonthActivated, remaining };
    },
    enabled: !!user,
  });
}
