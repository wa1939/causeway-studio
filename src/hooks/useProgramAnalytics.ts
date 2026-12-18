import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { TRACK_LABELS, type TrackType } from '@/types/auth';

export interface ProgramStats {
  total: number;
  joined: number;
  active: number;
  completed: number;
  inProgress: number;
  awaitingReview: number;
  completedMilestones: number;
  engagement7d: number;
  engaged7d: number;
}

export interface CategoryData { name: string; slug: string; count: number }
export interface TrackData { track: TrackType; count: number }
export interface TaskStats { available: number; claimed: number; inProgress: number; submitted: number; approved: number; rejected: number; hours7d: number }

export interface MemberEngagement {
  id: string;
  member_code: string;
  name_ar: string | null;
  name_en: string | null;
  email: string;
  status: string;
  entity: string | null;
  category: string | null;
  coordinator_ids: string[] | null;
  completion_track: string | null;
  last_login_at: string | null;
  profile_completion_percent: number;
  points7d: number;
  points30d: number;
  hours7d: number;
}

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/** Coordinators see only members assigned to them; admins and task leads acting as admins see everyone. */
function scope<T extends { contains: (c: string, v: unknown) => T }>(q: T, user: { id: string } | null, isAdmin: boolean, isCoordinator: boolean) {
  return isCoordinator && !isAdmin && user ? q.contains('coordinator_ids', [user.id]) : q;
}

async function loadMembers(user: { id: string } | null, isAdmin: boolean, isCoordinator: boolean) {
  const { data, error } = await scope(supabase
    .from('members')
    .select('id, member_code, name_ar, name_en, email, status, entity, category, coordinator_ids, completion_track, last_login_at, profile_completion_percent, user_id, updated_at'), user, isAdmin, isCoordinator);
  if (error) throw error;
  return data ?? [];
}

export function useProgramStats() {
  const { user, isAdmin, isCoordinator } = useAuth();
  return useQuery({
    queryKey: ['program-stats', user?.id, isAdmin, isCoordinator],
    queryFn: async (): Promise<ProgramStats> => {
      const members = await loadMembers(user, isAdmin, isCoordinator);
      const { data: tasks } = await supabase.from('tasks').select('id, status, member_id, estimated_hours, updated_at, created_at');
      const { data: points } = await supabase.from('point_transactions').select('member_id, points_awarded, created_at').gte('created_at', daysAgo(7));
      const week = daysAgo(7);
      const engaged = new Set<string>();
      members.forEach((m) => { if (m.last_login_at && m.last_login_at >= week) engaged.add(m.id); });
      (points ?? []).forEach((p) => engaged.add(p.member_id));
      (tasks ?? []).forEach((t) => { if (t.member_id && (t.updated_at ?? t.created_at) >= week) engaged.add(t.member_id); });
      const activeIds = new Set(members.filter((m) => ['terms_accepted', 'profile_complete', 'active'].includes(m.status)).map((m) => m.id));
      const engagedActive = [...engaged].filter((id) => activeIds.has(id)).length;
      return {
        total: members.length,
        joined: members.filter((m) => m.user_id).length,
        active: activeIds.size,
        completed: members.filter((m) => m.status === 'completed').length,
        inProgress: (tasks ?? []).filter((t) => ['claimed', 'in_progress'].includes(t.status)).length,
        awaitingReview: (tasks ?? []).filter((t) => t.status === 'submitted').length,
        completedMilestones: (tasks ?? []).filter((t) => t.status === 'approved').length,
        engagement7d: activeIds.size ? engagedActive / activeIds.size : 0,
        engaged7d: engagedActive,
      };
    },
    enabled: !!user,
  });
}

export function useCategoryDistribution() {
  const { user, isAdmin, isCoordinator } = useAuth();
  return useQuery({
    queryKey: ['category-distribution', user?.id, isAdmin, isCoordinator],
    queryFn: async (): Promise<CategoryData[]> => {
      const { data: categories } = await supabase.from('task_categories').select('name_ar, name_en');
      const label = new Map<string, string>();
      (categories ?? []).forEach((c) => {
        const key = (c.name_en || c.name_ar || '').toLowerCase();
        if (key) label.set(key, c.name_ar || c.name_en || '');
      });
      const members = await loadMembers(user, isAdmin, isCoordinator);
      const counts = new Map<string, number>();
      members.forEach((m) => { const k = m.category || 'other'; counts.set(k, (counts.get(k) ?? 0) + 1); });
      return [...counts.entries()].map(([slug, count]) => ({ slug, name: label.get(slug) ?? slug, count })).sort((a, b) => b.count - a.count);
    },
    enabled: !!user,
  });
}

export function useTrackDistribution() {
  const { user, isAdmin, isCoordinator } = useAuth();
  return useQuery({
    queryKey: ['track-distribution', user?.id, isAdmin, isCoordinator],
    queryFn: async (): Promise<TrackData[]> => {
      const members = await loadMembers(user, isAdmin, isCoordinator);
      const ids = members.map((m) => m.id);
      const q = supabase.from('track_preferences').select('track, member_id, status').in('member_id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']);
      const { data } = await q;
      const counts = new Map<TrackType, number>();
      (data ?? []).forEach((p) => { if (p.status === 'active' && p.track in TRACK_LABELS) counts.set(p.track, (counts.get(p.track) ?? 0) + 1); });
      return (Object.keys(TRACK_LABELS) as TrackType[]).map((track) => ({ track, count: counts.get(track) ?? 0 }));
    },
    enabled: !!user,
  });
}

export function useTaskStats() {
  const { user, isAdmin, isCoordinator } = useAuth();
  return useQuery({
    queryKey: ['task-stats', user?.id, isAdmin, isCoordinator],
    queryFn: async (): Promise<TaskStats> => {
      let q = supabase.from('tasks').select('id, status, estimated_hours, member_id, created_at, updated_at');
      if (isCoordinator && !isAdmin && user) {
        const members = await loadMembers(user, isAdmin, isCoordinator);
        q = q.in('member_id', members.length ? members.map((m) => m.id) : ['00000000-0000-0000-0000-000000000000']);
      }
      const { data } = await q;
      const by = (s: string) => (data ?? []).filter((t) => t.status === s).length;
      const hours7d = (data ?? []).filter((t) => (t.updated_at ?? t.created_at) >= daysAgo(7)).reduce((a, t) => a + (t.estimated_hours ?? 0), 0);
      return { available: by('available'), claimed: by('claimed'), inProgress: by('in_progress'), submitted: by('submitted'), approved: by('approved'), rejected: by('rejected'), hours7d };
    },
    enabled: !!user,
  });
}

export function useMemberEngagement() {
  const { user, isAdmin, isCoordinator } = useAuth();
  return useQuery({
    queryKey: ['member-engagement', user?.id, isAdmin, isCoordinator],
    queryFn: async (): Promise<MemberEngagement[]> => {
      const members = await loadMembers(user, isAdmin, isCoordinator);
      const { data: points } = await supabase.from('point_transactions').select('member_id, points_awarded, created_at').gte('created_at', daysAgo(30));
      const { data: tasks } = await supabase.from('tasks').select('member_id, estimated_hours, updated_at, created_at').gte('updated_at', daysAgo(7));
      const sum = (rows: typeof points, id: string, since?: string) => (rows ?? []).filter((r) => r.member_id === id && (!since || r.created_at >= since)).reduce((a, r) => a + r.points_awarded, 0);
      const hours = (id: string) => (tasks ?? []).filter((t) => t.member_id === id).reduce((a, t) => a + (t.estimated_hours ?? 0), 0);
      return members.map((m) => ({
        ...m, points7d: sum(points, m.id, daysAgo(7)), points30d: sum(points, m.id), hours7d: hours(m.id),
      }));
    },
    enabled: !!user,
  });
}

export function exportEngagementCSV(rows: MemberEngagement[], coordinators?: { user_id: string; email: string }[]) {
  const headers = ['الاسم', 'رقم العضو', 'البريد', 'الحالة', 'المجموعة', 'مجال الاهتمام', 'النقاط (30 يوم)', 'النقاط (7 أيام)', 'ساعات المهام (7 أيام)', 'آخر دخول', 'اكتمال الملف %', 'المنسّقون'];
  const coord = (ids: string[] | null) => (ids ?? []).map((id) => coordinators?.find((c) => c.user_id === id)?.email ?? id.slice(0, 8)).join('; ');
  const lines = [headers.join(',')].concat(rows.map((m) => [
    m.name_ar || m.name_en || '', m.member_code, m.email, m.status, m.entity || '', m.category || '', m.points30d, m.points7d, m.hours7d,
    m.last_login_at ? new Date(m.last_login_at).toLocaleDateString('en-CA') : '', m.profile_completion_percent ?? 0, coord(m.coordinator_ids),
  ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')));
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `member_engagement_${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
}
