import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface CoordinatorUser {
  user_id: string;
  email: string;
  name_ar?: string;
  name_en?: string;
  role: string;
}

// Fetch all users who can be account admins (admins and coordinators) with their names/emails
export function useCoordinatorUsers() {
  return useQuery({
    queryKey: ['account-admin-users'],
    queryFn: async (): Promise<CoordinatorUser[]> => {
      // First, try to get users with emails from edge function
      const { data: session } = await supabase.auth.getSession();

      if (session?.session?.access_token) {
        try {
          const { data: usersData, error: usersError } = await supabase.functions.invoke(
            'get-users-with-emails',
            {
              headers: {
                Authorization: `Bearer ${session.session.access_token}`,
              },
            }
          );

          if (usersError) {
            console.error('Error from edge function:', usersError);
          }

          // Handle both formats: { users: [...] } or direct array
          const usersArray = usersData?.users || (Array.isArray(usersData) ? usersData : null);

          if (usersArray && Array.isArray(usersArray)) {
            // Filter to only admins and coordinators
            const adminUsers = usersArray.filter((u: { roles?: string[] }) =>
              u.roles?.includes('admin') || u.roles?.includes('coordinator')
            );

            return adminUsers.map((u: { user_id: string; email: string; name_ar?: string; name_en?: string; roles?: string[] }) => ({
              user_id: u.user_id,
              email: u.email || 'بدون بريد',
              name_ar: u.name_ar,
              name_en: u.name_en,
              role: u.roles?.includes('admin') ? 'admin' : 'coordinator',
            }));
          }
        } catch (e) {
          console.error('Error fetching users with emails:', e);
        }
      }

      // Fallback: fetch from user_roles and try to match with members/invitations
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('*')
        .in('role', ['admin', 'coordinator'])
        .order('created_at', { ascending: false });

      if (rolesError) throw rolesError;

      // Get unique user IDs
      const userIds = [...new Set(rolesData?.map(r => r.user_id) || [])];

      // Try to get names from members table
      const { data: members } = await supabase
        .from('members')
        .select('user_id, name_ar, name_en, email')
        .in('user_id', userIds);

      // Try to get names from task_lead_invitations
      const { data: invitations } = await supabase
        .from('task_lead_invitations')
        .select('email, name')
        .eq('status', 'joined');

      const membersMap = new Map(members?.map(p => [p.user_id, p]) || []);
      const invitationsMap = new Map(invitations?.map(i => [i.email, i]) || []);

      // Build result
      const usersMap = new Map<string, CoordinatorUser>();
      rolesData?.forEach((role) => {
        if (!usersMap.has(role.user_id)) {
          const member = membersMap.get(role.user_id);
          usersMap.set(role.user_id, {
            user_id: role.user_id,
            email: member?.email || role.user_id.substring(0, 8) + '...',
            name_ar: member?.name_ar,
            name_en: member?.name_en,
            role: role.role,
          });
        }
      });

      return Array.from(usersMap.values());
    },
  });
}

// Mutation to assign account admins to a member
export function useAssignCoordinators() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      memberId,
      coordinatorIds,
      primaryCoordinator,
    }: {
      memberId: string;
      coordinatorIds: string[];
      primaryCoordinator?: string | null;
    }) => {
      const { error } = await supabase
        .from('members')
        .update({
          coordinator_ids: coordinatorIds,
          primary_coordinator: primaryCoordinator || null,
        })
        .eq('id', memberId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['scoped-members'] });
      queryClient.invalidateQueries({ queryKey: ['filtered-members'] });
      queryClient.invalidateQueries({ queryKey: ['cost-workload'] });
    },
  });
}

// Hook to get scoped member query - for account task_leads, scope to their assigned members
export function useScopedMembersQuery() {
  const { user, isAdmin, isCoordinator } = useAuth();

  return useQuery({
    queryKey: ['scoped-members', user?.id, isAdmin, isCoordinator],
    queryFn: async () => {
      let query = supabase
        .from('members')
        .select(`
          *,
          invitations(*),
          terms_acceptance(*),
          track_preferences(*)
        `)
        .order('created_at', { ascending: false });

      // If account task_lead (and not admin), filter by coordinator_ids containing their user_id
      if (isCoordinator && !isAdmin && user) {
        query = query.contains('coordinator_ids', [user.id]);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });
}
