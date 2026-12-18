import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';

export type UserRole = Tables<'user_roles'>;
export type TaskLeadInvitation = Tables<'task_lead_invitations'>;

export interface UserWithRoles {
  user_id: string;
  email: string;
  name_ar?: string;
  name_en?: string;
  roles: string[];
  created_at: string;
}

// Fetch all user roles grouped by user with real emails from edge function
export function useUsersWithRoles() {
  return useQuery({
    queryKey: ['users-with-roles'],
    queryFn: async (): Promise<UserWithRoles[]> => {
      const { data: { session } } = await supabase.auth.getSession();

      const response = await supabase.functions.invoke('get-users-with-emails', {
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : undefined,
      });

      if (response.error) {
        console.error('Edge function error:', response.error);
        throw new Error(response.error.message || 'Failed to fetch users');
      }

      // Handle both old format (array) and new format ({ users: array })
      const data = response.data;
      const usersArray = data?.users || (Array.isArray(data) ? data : []);

      // Ensure each user has required properties with defaults
      return usersArray.map((u: any) => ({
        user_id: u.user_id || '',
        email: u.email || '',
        name_ar: u.name_ar,
        name_en: u.name_en,
        roles: Array.isArray(u.roles) ? u.roles : [],
        created_at: u.created_at || '',
      }));
    },
  });
}

// Fetch task_lead invitations
export function useTaskLeadInvitations() {
  return useQuery({
    queryKey: ['task_lead-invitations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('task_lead_invitations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as TaskLeadInvitation[];
    },
  });
}

// Create task_lead/coordinator invitation
export function useCreateTaskLeadInvitation() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({ email, name, intended_role = 'task_lead' }: {
      email: string;
      name?: string | null;
      intended_role?: 'task_lead' | 'coordinator';
    }) => {
      const { data, error } = await supabase
        .from('task_lead_invitations')
        .insert({
          email,
          name,
          intended_role,
          created_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task_lead-invitations'] });
    },
  });
}

// Delete task_lead invitation
export function useDeleteTaskLeadInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('task_lead_invitations')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task_lead-invitations'] });
    },
  });
}

// Add role to user
type AppRole = 'admin' | 'task_lead' | 'member' | 'coordinator';

export function useAddUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase
        .from('user_roles')
        .insert({
          user_id: userId,
          role,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
    },
  });
}

// Remove role from user
export function useRemoveUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId)
        .eq('role', role);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
    },
  });
}
