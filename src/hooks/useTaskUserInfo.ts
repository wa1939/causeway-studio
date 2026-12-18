import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface UserInfo {
  id: string;
  email: string;
  name_ar?: string;
  name_en?: string;
}

// Batch fetch multiple task_leads' info using dedicated edge function
export function useTaskLeadsInfo(taskLeadIds: string[]) {
  const uniqueIds = [...new Set(taskLeadIds.filter(Boolean))];

  return useQuery({
    queryKey: ['task_leads-info', uniqueIds.sort().join(',')],
    queryFn: async () => {
      if (uniqueIds.length === 0) return {};

      const result: Record<string, UserInfo> = {};

      // Get session for auth
      const { data: session } = await supabase.auth.getSession();

      if (session?.session?.access_token) {
        try {
          const { data, error } = await supabase.functions.invoke(
            'get-task-users-info',
            {
              body: { user_ids: uniqueIds },
              headers: {
                Authorization: `Bearer ${session.session.access_token}`,
              },
            }
          );

          if (!error && data?.users) {
            Object.entries(data.users).forEach(([userId, info]: [string, unknown]) => {
              const userInfo = info as { email: string; name_ar?: string; name_en?: string };
              result[userId] = {
                id: userId,
                email: userInfo.email || 'بدون بريد',
                name_ar: userInfo.name_ar,
                name_en: userInfo.name_en,
              };
            });
            if (Object.keys(result).length > 0) {
              return result;
            }
          }
        } catch (e) {
          console.error('Error fetching users from edge function:', e);
        }
      }

      // Fallback 1: Get from members table (if task_lead is also a member)
      const { data: members } = await supabase
        .from('members')
        .select('user_id, name_ar, name_en, email')
        .in('user_id', uniqueIds);

      members?.forEach((p) => {
        if (p.user_id && !result[p.user_id]) {
          result[p.user_id] = {
            id: p.user_id,
            email: p.email,
            name_ar: p.name_ar,
            name_en: p.name_en,
          };
        }
      });

      // Fallback 2: Get from task_lead_invitations table (for task_leads who joined)
      const { data: taskLeadInvitations } = await supabase
        .from('task_lead_invitations')
        .select('email, name')
        .eq('status', 'joined');

      // We need to match by checking tasks for task_lead emails
      // For now, if we still have missing task_leads, try to get their email from auth session
      // This is a workaround since we can't query auth.users directly from frontend

      // Fallback 3: For any remaining task_leads, use the current user's metadata if they are a task_lead
      if (session?.session?.user) {
        const currentUser = session.session.user;
        if (uniqueIds.includes(currentUser.id) && !result[currentUser.id]) {
          const fullName = currentUser.user_metadata?.full_name;
          result[currentUser.id] = {
            id: currentUser.id,
            email: currentUser.email || 'بدون بريد',
            name_ar: fullName,
            name_en: fullName,
          };
        }
      }

      // For task_leads we found in invitations, try to match by email
      if (taskLeadInvitations && taskLeadInvitations.length > 0) {
        // Check each task_lead invitation against known emails
        for (const userId of uniqueIds) {
          if (!result[userId]) {
            // We don't have direct email mapping, but we can add a placeholder
            // The edge function is the proper way, but as ultimate fallback:
            result[userId] = {
              id: userId,
              email: 'مسؤول المهام',
              name_ar: 'مسؤول المهمة',
              name_en: 'Task TaskLead',
            };
          }
        }
      }

      return result;
    },
    enabled: uniqueIds.length > 0,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
}

// Fetch pending task_lead info from task_lead_invitations table by email
export function usePendingTaskLeadsInfo(emails: string[]) {
  const uniqueEmails = [...new Set(emails.filter(Boolean))];

  return useQuery({
    queryKey: ['pending-task_leads-info', uniqueEmails.sort().join(',')],
    queryFn: async () => {
      if (uniqueEmails.length === 0) return {};

      const result: Record<string, { email: string; name?: string; status: string }> = {};

      // Query task_lead_invitations table
      const { data: invitations } = await supabase
        .from('task_lead_invitations')
        .select('email, name, status')
        .in('email', uniqueEmails);

      invitations?.forEach((inv) => {
        const lowerEmail = inv.email.toLowerCase();
        result[lowerEmail] = {
          email: inv.email,
          name: inv.name || undefined,
          status: inv.status,
        };
      });

      // For any emails not found in invitations, create placeholder
      for (const email of uniqueEmails) {
        const lowerEmail = email.toLowerCase();
        if (!result[lowerEmail]) {
          result[lowerEmail] = {
            email: email,
            name: undefined,
            status: 'unknown',
          };
        }
      }

      return result;
    },
    enabled: uniqueEmails.length > 0,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
}

// Batch fetch multiple members' info using edge function (for task_leads who can't read members table directly)
export function useMembersInfo(memberIds: string[]) {
  const uniqueIds = [...new Set(memberIds.filter(Boolean))];

  return useQuery({
    queryKey: ['members-info', uniqueIds.sort().join(',')],
    queryFn: async () => {
      if (uniqueIds.length === 0) return {};

      const result: Record<string, UserInfo> = {};

      // Get session for auth
      const { data: session } = await supabase.auth.getSession();

      if (session?.session?.access_token) {
        try {
          // Use edge function to get member info (bypasses RLS for task_leads)
          const { data, error } = await supabase.functions.invoke(
            'get-task-users-info',
            {
              body: { member_ids: uniqueIds },
              headers: {
                Authorization: `Bearer ${session.session.access_token}`,
              },
            }
          );

          if (!error && data?.members) {
            Object.entries(data.members).forEach(([memberId, info]: [string, unknown]) => {
              const userInfo = info as { email: string; name_ar?: string; name_en?: string };
              result[memberId] = {
                id: memberId,
                email: userInfo.email || 'بدون بريد',
                name_ar: userInfo.name_ar,
                name_en: userInfo.name_en,
              };
            });
            if (Object.keys(result).length > 0) {
              return result;
            }
          }
        } catch (e) {
          console.error('Error fetching members from edge function:', e);
        }
      }

      // Fallback: Try direct query (works for admins and RLS-allowed queries)
      const { data: members } = await supabase
        .from('members')
        .select('id, name_ar, name_en, email')
        .in('id', uniqueIds);

      members?.forEach((p) => {
        if (!result[p.id]) {
          result[p.id] = {
            id: p.id,
            email: p.email,
            name_ar: p.name_ar,
            name_en: p.name_en,
          };
        }
      });

      // Ultimate fallback: For any remaining members, add placeholder
      for (const memberId of uniqueIds) {
        if (!result[memberId]) {
          result[memberId] = {
            id: memberId,
            email: 'العضو',
            name_ar: 'العضو',
            name_en: 'Member',
          };
        }
      }

      return result;
    },
    enabled: uniqueIds.length > 0,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
}
