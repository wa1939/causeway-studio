export type AppRole = 'admin' | 'member' | 'task_lead' | 'coordinator';

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export type MemberStatus =
  | 'invited'
  | 'joined'
  | 'terms_accepted'
  | 'profile_complete'
  | 'active'
  | 'completed'
  | 'exempt'
  | 'removed'
  | 'withdrawn';

export type InvitationStatus =
  | 'pending'
  | 'sent'
  | 'opened'
  | 'joined'
  | 'expired';

export type TrackType =
  | 'group_projects'
  | 'learning_circles'
  | 'mentoring'
  | 'workshops'
  | 'challenges'
  | 'tasks';

export type CostType = 'committed' | 'activated';

export type ActivityEventType =
  | 'login'
  | 'logout'
  | 'profile_update'
  | 'terms_accept'
  | 'track_select'
  | 'attachment_upload'
  | 'page_view';

export interface Member {
  id: string;
  user_id: string | null;
  member_code: string;
  name_ar: string;
  name_en: string | null;
  email: string;
  phone: string | null;
  entity: string | null;
  status: MemberStatus;
  attachment_url: string | null;
  skills: string[] | null;
  bio: string | null;
  linkedin_url: string | null;
  last_login_at: string | null;
  login_count: number;
  profile_completion_percent: number;
  created_at: string;
  updated_at: string;
}

export interface Invitation {
  id: string;
  member_id: string;
  token: string;
  status: InvitationStatus;
  sent_at: string | null;
  opened_at: string | null;
  joined_at: string | null;
  expires_at: string | null;
  resend_count: number;
  last_resent_at: string | null;
  created_at: string;
}

export interface TrackPreference {
  id: string;
  member_id: string;
  track: TrackType;
  priority: number;
  is_eligible: boolean;
  eligibility_reason: string | null;
  applied_at: string;
  status: string;
  created_at: string;
}

export interface TermsAcceptance {
  id: string;
  member_id: string;
  user_id: string | null;
  accepted_at: string;
  terms_version: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export const TRACK_LABELS: Record<TrackType, { ar: string; en: string }> = {
  group_projects: { ar: 'مشاريع جماعية', en: 'Group Projects' },
  learning_circles: { ar: 'حلقات التعلم', en: 'Learning Circles' },
  mentoring: { ar: 'إرشاد وموجّهة', en: 'Mentoring' },
  workshops: { ar: 'ورش عمل', en: 'Workshops' },
  challenges: { ar: 'تحديات', en: 'Challenges' },
  tasks: { ar: 'المهام المفتوحة', en: 'Open Tasks' },
};

/** Track select options for forms, derived from TRACK_LABELS. */
export const TRACK_OPTIONS = (Object.keys(TRACK_LABELS) as TrackType[]).map((value) => ({ value, label: TRACK_LABELS[value].ar }));

export const STATUS_LABELS: Record<MemberStatus, { ar: string; en: string; color: string }> = {
  invited: { ar: 'مدعو', en: 'Invited', color: 'bg-muted text-muted-foreground' },
  joined: { ar: 'انضم', en: 'Joined', color: 'bg-blue-100 text-blue-800' },
  terms_accepted: { ar: 'قبل شروط العضوية', en: 'Terms Accepted', color: 'bg-purple-100 text-purple-800' },
  profile_complete: { ar: 'اكتمل الملف', en: 'Profile Complete', color: 'bg-cyan-100 text-cyan-800' },
  active: { ar: 'نشط', en: 'Active', color: 'bg-success/20 text-success' },
  completed: { ar: 'أكمل البرنامج', en: 'Completed', color: 'bg-emerald-100 text-emerald-800' },
  exempt: { ar: 'معفى', en: 'Exempt', color: 'bg-warning/20 text-warning-foreground' },
  removed: { ar: 'محذوف', en: 'Removed', color: 'bg-destructive/20 text-destructive' },
  withdrawn: { ar: 'منسحب', en: 'Withdrawn', color: 'bg-orange-100 text-orange-800' },
};
