import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type AuditAction =
  | 'IMPORT'
  | 'EXPORT'
  | 'CREATE_MEMBER'
  | 'UPDATE_MEMBER'
  | 'DELETE_MEMBER'
  | 'RESEND_INVITE'
  | 'SEND_INVITE'
  | 'TERMS_ACCEPT'
  | 'PROFILE_UPDATE'
  | 'TRACK_SELECT'
  | 'TASK_CREATE'
  | 'TASK_UPDATE'
  | 'POINTS_AWARD'
  | 'POINTS_RESET'
  | 'COST_CREATE'
  | 'SETTINGS_UPDATE';

interface AuditLogEntry {
  action: AuditAction;
  entity_type: string;
  entity_id?: string;
  old_data?: Record<string, any>;
  new_data?: Record<string, any>;
}

export function useAuditLog() {
  const { user } = useAuth();

  const logAction = async (entry: AuditLogEntry) => {
    if (!user) return;

    try {
      await supabase.from('audit_log').insert({
        user_id: user.id,
        action: entry.action,
        entity_type: entry.entity_type,
        entity_id: entry.entity_id || null,
        old_data: entry.old_data || null,
        new_data: entry.new_data || null,
        user_agent: navigator.userAgent,
      });
    } catch (error) {
      console.error('Failed to log audit action:', error);
    }
  };

  return { logAction };
}

// Standalone function for cases where hook can't be used
export async function logAuditAction(
  userId: string,
  entry: AuditLogEntry
) {
  try {
    await supabase.from('audit_log').insert({
      user_id: userId,
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id || null,
      old_data: entry.old_data || null,
      new_data: entry.new_data || null,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
    });
  } catch (error) {
    console.error('Failed to log audit action:', error);
  }
}
