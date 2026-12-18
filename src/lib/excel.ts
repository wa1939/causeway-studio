import * as XLSX from 'xlsx';
import type { Member } from '@/hooks/useMembers';
import { TRACK_LABELS, type TrackType } from '@/types/auth';

/** Track keys in template column order. */
export const TRACK_KEYS: TrackType[] = ['group_projects', 'learning_circles', 'mentoring', 'workshops', 'challenges', 'tasks'];

export interface ImportedMember {
  member_code: string;
  name_ar: string;
  name_en?: string;
  email?: string;
  phone?: string;
  entity?: string; // group inside the workspace
  category?: string; // interest area slug
  location?: string;
  experience_level?: string;
  coordinator_email?: string;
  notes?: string;
  tracks: Record<TrackType, boolean>;
}

export interface ImportValidation {
  valid: ImportedMember[];
  updates: ImportedMember[]; // rows whose member code already exists
  errors: { row: number; message: string; data: any }[];
  warnings: { row: number; message: string; data: any }[];
}

// Human header → track key (English + Arabic). Compact "TrackN_Name" forms are accepted for typed sheets.
const TRACK_HEADERS: Record<TrackType, string[]> = {
  group_projects: ['Track: Group Projects', 'مسار: مشاريع جماعية', 'Track1_GroupProjects'],
  learning_circles: ['Track: Learning Circles', 'مسار: حلقات التعلم', 'Track2_LearningCircles'],
  mentoring: ['Track: Mentoring', 'مسار: الإرشاد', 'Track3_Mentoring'],
  workshops: ['Track: Workshops', 'مسار: ورش العمل', 'Track4_Workshops'],
  challenges: ['Track: Challenges', 'مسار: التحديات', 'Track5_Challenges'],
  tasks: ['Track: Open Tasks', 'مسار: المهام المفتوحة', 'Track6_OpenTasks'],
};

const COLUMN_MAP: Record<string, keyof ImportedMember> = {
  'Member Code*': 'member_code', MemberCode: 'member_code', 'Member Code': 'member_code', 'Member ID': 'member_code', member_code: 'member_code',
  'رقم العضو*': 'member_code', 'رقم العضو': 'member_code',
  'Full Name (Arabic)*': 'name_ar', FullName: 'name_ar', 'Full Name': 'name_ar', Name: 'name_ar', name_ar: 'name_ar', 'الاسم بالعربية*': 'name_ar', الاسم: 'name_ar',
  'Full Name (English)': 'name_en', 'English Name': 'name_en', name_en: 'name_en', 'الاسم بالإنجليزية': 'name_en',
  Email: 'email', 'Primary Email': 'email', email: 'email', 'البريد الإلكتروني': 'email',
  Phone: 'phone', Mobile: 'phone', 'Primary Phone': 'phone', phone: 'phone', الجوال: 'phone', الهاتف: 'phone',
  Group: 'entity', Entity: 'entity', entity: 'entity', المجموعة: 'entity',
  'Interest Area': 'category', Category: 'category', category: 'category', 'مجال الاهتمام': 'category',
  Location: 'location', City: 'location', location: 'location', المدينة: 'location',
  'Experience Level': 'experience_level', experience_level: 'experience_level', المستوى: 'experience_level',
  'Coordinator Email': 'coordinator_email', coordinator_email: 'coordinator_email', 'بريد المنسّق': 'coordinator_email',
  Notes: 'notes', notes: 'notes', ملاحظات: 'notes',
};

// Interest areas are free-form slugs; these aliases keep common spellings consistent.
const CATEGORY_ALIASES: Record<string, string> = {
  تصميم: 'design', design: 'design',
  إلكترونيات: 'electronics', electronics: 'electronics',
  برمجة: 'software', software: 'software',
  إعلام: 'media', media: 'media',
  مجتمع: 'community', community: 'community',
  أعمال: 'business', business: 'business',
};

export const TEMPLATE_HEADERS = [
  'Member Code*', 'Full Name (Arabic)*', 'Full Name (English)', 'Email', 'Phone', 'Group', 'Interest Area', 'Location', 'Experience Level',
  'Coordinator Email', 'Notes', ...TRACK_KEYS.map((k) => TRACK_HEADERS[k][0]),
];

const TRACK_HEADER_INDEX: Record<string, TrackType> = Object.fromEntries(
  TRACK_KEYS.flatMap((k) => TRACK_HEADERS[k].map((h) => [h.toLowerCase(), k] as const)),
);

const str = (v: unknown) => (v == null ? '' : String(v).trim());
const truthy = (v: string) => ['yes', 'y', 'true', '1', 'نعم'].includes(v.toLowerCase());

export function normalizeCategory(value: string) {
  const v = str(value);
  if (!v) return '';
  return CATEGORY_ALIASES[v] ?? v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

/** Parse the first sheet of an .xlsx/.xls/.xlsb file into ImportedMember rows. */
export async function parseExcelFile(file: File): Promise<ImportedMember[]> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rows.map((row) => {
    const out: Partial<ImportedMember> = { tracks: Object.fromEntries(TRACK_KEYS.map((k) => [k, false])) as ImportedMember['tracks'] };
    for (const [header, raw] of Object.entries(row)) {
      const key = header.trim();
      const track = TRACK_HEADER_INDEX[key.toLowerCase()];
      if (track) { out.tracks![track] = truthy(str(raw)); continue; }
      const field = COLUMN_MAP[key];
      if (!field) continue;
      if (field === 'category') out.category = normalizeCategory(str(raw));
      else (out as Record<string, unknown>)[field] = str(raw);
    }
    out.member_code = str(out.member_code);
    out.name_ar = str(out.name_ar);
    return out as ImportedMember;
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateImportData(data: ImportedMember[], existingEmails: string[], existingMemberIds: string[]): ImportValidation {
  const result: ImportValidation = { valid: [], updates: [], errors: [], warnings: [] };
  const seenCodes = new Set<string>();
  const emails = new Set(existingEmails.map((e) => e.toLowerCase()));
  const codes = new Set(existingMemberIds.map((c) => c.toLowerCase()));
  data.forEach((row, i) => {
    const n = i + 2; // sheet row (header is row 1)
    if (!row.member_code) result.errors.push({ row: n, message: 'Member code is required', data: row });
    if (!row.name_ar) result.errors.push({ row: n, message: 'Name is required', data: row });
    const code = row.member_code.toLowerCase();
    if (code && seenCodes.has(code)) result.errors.push({ row: n, message: `Duplicate member code in file: ${row.member_code}`, data: row });
    seenCodes.add(code);
    if (row.email && !EMAIL_RE.test(row.email)) result.errors.push({ row: n, message: `Invalid e-mail: ${row.email}`, data: row });
    if (!row.email) result.warnings.push({ row: n, message: 'No e-mail — this member cannot be invited by e-mail', data: row });
    else if (emails.has(row.email.toLowerCase()) && !codes.has(code)) result.warnings.push({ row: n, message: `E-mail already exists: ${row.email}`, data: row });
    if (result.errors.some((e) => e.row === n)) return;
    (code && codes.has(code) ? result.updates : result.valid).push(row);
  });
  return result;
}

export function exportMembersToExcel(members: (Member & { invitations?: any[]; terms_acceptance?: any; track_preferences?: any[] })[]) {
  const exportData = members.map((p) => {
    const invitation = p.invitations?.[0];
    const terms = p.terms_acceptance;
    const tracks = p.track_preferences || [];
    const hasTrack = (track: TrackType) => (tracks.some((t: any) => t.track === track) ? 'YES' : 'NO');
    const d = (v?: string | null) => (v ? new Date(v).toLocaleDateString('en-US') : '');
    const row: Record<string, unknown> = {
      'Member Code': p.member_code,
      'Name (Arabic)': p.name_ar,
      'Name (English)': p.name_en || '',
      Email: p.email,
      Phone: p.phone || '',
      Group: p.entity || '',
      'Interest Area': p.category || '',
      Location: p.location || '',
      'Experience Level': p.experience_level || '',
    };
    TRACK_KEYS.forEach((k) => { row[`Track: ${TRACK_LABELS[k].en}`] = hasTrack(k); });
    return {
      ...row,
      Status: p.status,
      InvitationStatus: invitation?.status || 'not_created',
      InvitationSentAt: d(invitation?.sent_at),
      JoinedAt: p.user_id ? d(p.created_at) : '',
      TermsAcceptedAt: d(terms?.accepted_at),
      LastLoginAt: d(p.last_login_at),
      ProfileCompletion: `${p.profile_completion_percent || 0}%`,
      CreatedAt: d(p.created_at),
    };
  });
  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Members');
  worksheet['!cols'] = Object.keys(exportData[0] ?? { a: '' }).map((k) => ({ wch: Math.min(32, Math.max(12, k.length + 4)) }));
  const fileName = `members_export_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}

/** Template with two placeholder rows (a community makers club). */
export function downloadImportTemplate() {
  const example = (code: string, ar: string, en: string, email: string, interest: string, tracks: Partial<Record<TrackType, boolean>>) => {
    const row: Record<string, unknown> = {
      'Member Code*': code, 'Full Name (Arabic)*': ar, 'Full Name (English)': en, Email: email, Phone: '', Group: 'Group A',
      'Interest Area': interest, Location: '', 'Experience Level': 'beginner', 'Coordinator Email': '', Notes: '',
    };
    TRACK_KEYS.forEach((k) => { row[TRACK_HEADERS[k][0]] = tracks[k] ? 'YES' : 'NO'; });
    return row;
  };
  // Two placeholder rows showing the expected shape; replace them with real members.
  const worksheet = XLSX.utils.json_to_sheet([
    example('M-010', 'الاسم بالعربية', 'Name in English', 'name@example.org', 'design', { group_projects: true, tasks: true }),
    example('M-011', 'الاسم بالعربية', 'Name in English', 'name@example.org', 'electronics', { workshops: true, mentoring: true }),
], { header: TEMPLATE_HEADERS });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Members');
  worksheet['!cols'] = TEMPLATE_HEADERS.map((h) => ({ wch: Math.min(30, Math.max(14, h.length + 4)) }));
  XLSX.writeFile(workbook, 'members_import_template.xlsx');
}
