import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';

export type CostLedgerEntry = Tables<'cost_ledger'> & {
  members?: Pick<Tables<'members'>, 'name_ar' | 'member_code' | 'entity'>;
};

export type CostSetting = Tables<'cost_settings'>;
export type CostSettingInsert = TablesInsert<'cost_settings'>;

export function useCostLedger(memberId?: string) {
  const { user, isAdmin, isCoordinator } = useAuth();

  return useQuery({
    queryKey: ['cost-ledger', memberId || 'all', user?.id, isAdmin, isCoordinator],
    queryFn: async () => {
      // First get scoped member IDs for account task_leads
      let scopedMemberIds: string[] = [];

      if (isCoordinator && !isAdmin && user && !memberId) {
        const { data: members } = await supabase
          .from('members')
          .select('id')
          .contains('coordinator_ids', [user.id]);
        scopedMemberIds = members?.map(p => p.id) || [];
      }

      let query = supabase
        .from('cost_ledger')
        .select('*, members (name_ar, member_code, entity)')
        .order('incurred_at', { ascending: false })
        .order('created_at', { ascending: false });

      if (memberId) {
        query = query.eq('member_id', memberId);
      } else if (isCoordinator && !isAdmin && scopedMemberIds.length > 0) {
        query = query.in('member_id', scopedMemberIds);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as CostLedgerEntry[];
    },
    enabled: memberId ? !!memberId : !!user,
  });
}

export function useAddCostEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (entry: TablesInsert<'cost_ledger'>) => {
      const { data, error } = await supabase
        .from('cost_ledger')
        .insert(entry)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cost-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['cost-ledger', data.member_id] });
      queryClient.invalidateQueries({ queryKey: ['cost-summary'] });
      queryClient.invalidateQueries({ queryKey: ['member', data.member_id] });
    },
  });
}

export function useCostSettings() {
  return useQuery({
    queryKey: ['cost-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cost_settings')
        .select('*')
        .order('setting_key', { ascending: true });

      if (error) throw error;
      return data as CostSetting[];
    },
  });
}

export function useUpsertCostSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (setting: Partial<CostSettingInsert> & { id?: string }) => {
      if (setting.id) {
        const { data, error } = await supabase
          .from('cost_settings')
          .update({
            setting_key: setting.setting_key,
            setting_value: setting.setting_value,
            description: setting.description ?? null,
            updated_by: setting.updated_by ?? null,
          })
          .eq('id', setting.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      }

      const { data, error } = await supabase
        .from('cost_settings')
        .insert({
          setting_key: setting.setting_key!,
          setting_value: setting.setting_value || 0,
          description: setting.description ?? null,
          updated_by: setting.updated_by ?? null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cost-settings'] });
    },
  });
}
