/**
 * SYNTHETIC FIXTURE DATA — dev/test only. Never imported by the production bundle.
 *
 * Every person, organisation and identifier here is fictional. The example program is a
 * community makers club ("Makers Club") preparing a public showcase:
 *   - names use "العينة" ("the sample") as the family name
 *   - e-mails use the reserved .test TLD (RFC 6761); member codes are M-00x
 *   - no real customer, location, date or programme number
 */

const now = Date.now();
export const daysAgo = (d: number, hourOffset = 0) => new Date(now - d * 86400_000 + hourOffset * 3600_000).toISOString();
export const daysAhead = (d: number) => new Date(now + d * 86400_000).toISOString();

const P = '10000000-0000-4000-8000-0000000000'; // member ids …01…08
const U = '20000000-0000-4000-8000-0000000000'; // auth user ids …01 (member), …09 (task lead), …11 (coordinator), …10 (admin)
const pid = (n: number) => `${P}${String(n).padStart(2, '0')}`;
const uid = (n: number) => `${U}${String(n).padStart(2, '0')}`;

export const PERSONAS = {
  member: { id: uid(1), email: 'sara.sample@example.test', name: 'سارة العينة' },
  task_lead: { id: uid(9), email: 'amir.sample@example.test', name: 'أمير العينة' },
  coordinator: { id: uid(11), email: 'coordinator.sample@example.test', name: 'هند العينة' },
  admin: { id: uid(10), email: 'admin.sample@example.test', name: 'مشرف العينة' },
};

const member = (n: number, nameAr: string, nameEn: string, email: string, category: string, status: string, extra: Record<string, unknown> = {}) => ({
  id: pid(n), user_id: status === 'invited' ? null : uid(n), member_code: `M-00${n}`, name_ar: nameAr, name_en: nameEn,
  email, phone: null, entity: 'Makers Club', category, location: null, experience_level: n <= 3 ? 'intermediate' : 'beginner',
  bio: n === 1 ? 'أحب التصميم وصناعة المجسمات؛ أعمل على ملصقات وأفيشات العرض القادم.' : null,
  attachment_url: n <= 5 ? `attachments/${pid(n)}/portfolio.pdf` : null, linkedin_url: null,
  skills: n === 1 ? ['التصميم', 'الإخراج الفني', 'تنسيق الصفحات', 'الملصقات'] : n === 4 ? ['javascript', 'automation'] : ['maker basics'],
  status, coordinator_ids: n % 2 ? [uid(11)] : [], primary_coordinator: n % 2 ? uid(11) : null, pending_coordinator_email: null,
  completion_track: status === 'completed' ? 'group_projects' : null, completion_date: status === 'completed' ? daysAgo(12) : null, completion_note: null,
  last_login_at: n <= 4 ? daysAgo(n - 1) : daysAgo(8 + n), login_count: 12 - n, profile_completion_percent: status === 'invited' ? 0 : 100,
  profile_completed_at: status === 'invited' ? null : daysAgo(30 - n), created_at: daysAgo(40), updated_at: daysAgo(1),
  ...extra,
});

export const members = [
  member(1, 'سارة العينة', 'Sara Sample', 'sara.sample@example.test', 'design', 'active'),
  member(2, 'أحمد العينة', 'Ahmed Sample', 'ahmed.sample@example.test', 'electronics', 'completed'),
  member(3, 'نورة العينة', 'Nora Sample', 'nora.sample@example.test', 'media', 'active'),
  member(4, 'خالد العينة', 'Khaled Sample', 'khaled.sample@example.test', 'software', 'profile_complete'),
  member(5, 'ريما العينة', 'Reema Sample', 'reema.sample@example.test', 'design', 'joined'),
  member(6, 'فهد العينة', 'Fahad Sample', 'fahad.sample@example.test', 'software', 'terms_accepted'),
  member(7, 'لمى العينة', 'Lama Sample', 'lama.sample@example.test', 'media', 'invited'),
  member(8, 'طارق العينة', 'Tariq Sample', 'tariq.sample@example.test', 'electronics', 'invited'),
];

export const user_roles = [
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `r${n}`, user_id: uid(n), role: 'member', created_at: daysAgo(35) })),
  { id: 'r9', user_id: uid(9), role: 'task_lead', created_at: daysAgo(60) },
  { id: 'r10', user_id: uid(10), role: 'admin', created_at: daysAgo(90) },
  { id: 'r11', user_id: uid(11), role: 'coordinator', created_at: daysAgo(60) },
];

export const terms_acceptance = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `c${n}`, member_id: pid(n), user_id: uid(n), accepted_at: daysAgo(31 - n), terms_version: '1.0', ip_address: null, user_agent: null, created_at: daysAgo(31 - n),
}));

export const task_categories = [
  { id: 'c1', slug: 'design', name_ar: 'التصميم', name_en: 'Design', icon: 'Palette', created_at: daysAgo(90) },
  { id: 'c2', slug: 'electronics', name_ar: 'الإلكترونيات', name_en: 'Electronics', icon: 'Cpu', created_at: daysAgo(90) },
  { id: 'c3', slug: 'software', name_ar: 'البرمجة', name_en: 'Software', icon: 'Code2', created_at: daysAgo(90) },
  { id: 'c4', slug: 'media', name_ar: 'الإعلام', name_en: 'Media', icon: 'Megaphone', created_at: daysAgo(90) },
];

const base = { assigned_by: uid(9), claimed_at: null, start_date: null, submitted_at: null, approved_at: null, approved_by: null, task_lead_rating: null, rating_notes: null, rejection_reason: null, points_awarded: null, challenges: null, lessons_learned: null, support_document_url: null, escalation_level: 'normal', pending_task_lead_email: null, max_members: 1 };

export const tasks = [
  { ...base, id: 't1', title: 'جهّز ملصقات المعروضات', description: 'صمّم واطبع ملصقات الأسماء والوصف لكل معروض في العرض العام (نحو ٢٠ معروضًا) بخط مقروء ومقاس موحّد.', requirements: 'سلّم ملف الطباعة مع نموذج واحد بالحجم الفعلي.', category: 'design', estimated_hours: 12, member_id: null, status: 'available', deadline: daysAhead(9), created_at: daysAgo(2), updated_at: daysAgo(2) },
  { ...base, id: 't2', title: 'مسودة مخطط قاعة العرض', description: 'ارسم مخططًا أوليًا لتوزيع الطاولات والممرات في القاعة مع مساحة لركن الورش.', requirements: 'ارفق مخططًا يوضح المداخل ومواقع الطاولات.', category: 'design', estimated_hours: 8, member_id: pid(1), status: 'in_progress', claimed_at: daysAgo(3), start_date: daysAgo(2), deadline: daysAhead(6), created_at: daysAgo(6), updated_at: daysAgo(1) },
  { ...base, id: 't3', title: 'توصيل إضاءة قوس المدخل', description: 'توصيل شرائط LED لقوس المدخل مع مفتاح تشغيل آمن واختبار التشغيل.', requirements: 'أرفق صورة للإضاءة بعد التشغيل، وحدّد موضع المفتاح على مخطط القاعة.', category: 'electronics', estimated_hours: 6, member_id: pid(2), status: 'submitted', claimed_at: daysAgo(5), start_date: daysAgo(4), deadline: daysAhead(4), created_at: daysAgo(7), updated_at: daysAgo(1), submitted_at: daysAgo(1), challenges: 'الحاجة إلى تمديد كهربائي إضافي عند المدخل' },
  { ...base, id: 't4', title: 'صفحة جدول العرض على الموقع', description: 'صفحة بسيطة تعرض جدول الجلسات وأسماء العارضين، متوافقة مع الهاتف.', requirements: 'أرفق رابط معاينة يعمل على الهاتف.', category: 'software', estimated_hours: 10, member_id: pid(4), status: 'submitted', claimed_at: daysAgo(6), start_date: daysAgo(5), deadline: daysAhead(3), created_at: daysAgo(8), updated_at: daysAgo(0, -3), submitted_at: daysAgo(0, -3) },
  { ...base, id: 't5', title: 'طباعة وتعليق الملصقات الدعائية', description: 'طباعة ٣٠ ملصقًا دعائيًا وتعليقها في مداخل القاعة حسب المخطط.', requirements: null, category: 'media', estimated_hours: 5, member_id: pid(1), status: 'approved', claimed_at: daysAgo(14), start_date: daysAgo(13), deadline: daysAgo(4), created_at: daysAgo(16), updated_at: daysAgo(3), submitted_at: daysAgo(5), approved_at: daysAgo(3), approved_by: uid(9), task_lead_rating: 5, rating_notes: 'عمل مرتب وسلّم قبل الموعد.', points_awarded: 750 },
  { ...base, id: 't6', title: 'لافتات ركن الورش', description: 'تصميم ثلاث لافتات إرشادية لركن الورش.', requirements: 'ارفق نسخة جاهزة للطباعة بمقاس موحّد.', category: 'design', estimated_hours: 4, member_id: pid(1), status: 'rejected', claimed_at: daysAgo(11), start_date: daysAgo(10), deadline: daysAgo(3), created_at: daysAgo(13), updated_at: daysAgo(3), submitted_at: daysAgo(4), rejection_reason: 'المقاسات لا تطابق المقاسات المعتمدة للطباعة، والخط صغير جدًا من بعيد.' },
  { ...base, id: 't7', title: 'جمع المشاركات في السحب على الورش', description: 'تنسيق استمارات المشاركات وفرزها حسب الورشة.', requirements: null, category: 'media', estimated_hours: 3, member_id: pid(3), status: 'claimed', claimed_at: daysAgo(1), deadline: daysAhead(12), created_at: daysAgo(3), updated_at: daysAgo(1) },
];

export const point_rules = [
  { id: 'pr1', action_slug: 'daily_login', display_name: 'Daily login', display_name_ar: 'تسجيل الدخول اليومي', description: 'يُمنح مرة يوميًا', points_value: 10, category: 'engagement', is_active: true, is_dynamic: false, created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'pr2', action_slug: 'checkin_logged', display_name: 'Check-in logged', display_name_ar: 'تسجيل متابعة', description: 'عن كل متابعة موثقة', points_value: 50, category: 'engagement', is_active: true, is_dynamic: false, created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'pr3', action_slug: 'certificate_approved', display_name: 'Certificate approved', display_name_ar: 'اعتماد شهادة', description: 'عند اعتماد الشهادة', points_value: 75, category: 'learning', is_active: true, is_dynamic: false, created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'pr4', action_slug: 'task_approved', display_name: 'Task approved', display_name_ar: 'اعتماد مهمة', description: 'الساعات × النقاط لكل ساعة', points_value: 0, category: 'tasks', is_active: true, is_dynamic: true, created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'pr5', action_slug: 'challenges_track_entry', display_name: 'Challenges Track Entry Bonus', display_name_ar: 'مكافأة الانضمام لمسار التحديات', description: 'مرة واحدة', points_value: 500, category: 'track', is_active: true, is_dynamic: false, created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'pr6', action_slug: 'profile_completed', display_name: 'Profile completed', display_name_ar: 'إكمال الملف', description: 'مرة واحدة', points_value: 100, category: 'onboarding', is_active: true, is_dynamic: false, created_at: daysAgo(90), updated_at: daysAgo(90) },
];

const period = new Date().toISOString().slice(0, 7);
export const point_transactions = [
  { id: 'pt1', member_id: pid(1), action_slug: 'profile_completed', points_awarded: 100, reason: 'إكمال الملف', reference_type: 'profile', reference_id: pid(1), period_month: period, metadata: null, created_by: null, created_at: daysAgo(29) },
  { id: 'pt2', member_id: pid(1), action_slug: 'task_approved', points_awarded: 750, reason: 'اعتماد مهمة: طباعة وتعليق الملصقات الدعائية', reference_type: 'task', reference_id: 't5', period_month: period, metadata: { hours: 5, rate: 150 }, created_by: uid(9), created_at: daysAgo(3) },
  { id: 'pt3', member_id: pid(1), action_slug: 'checkin_logged', points_awarded: 50, reason: 'متابعة مع: أمير العينة', reference_type: 'checkin', reference_id: 'iv1', period_month: period, metadata: null, created_by: null, created_at: daysAgo(9) },
  { id: 'pt4', member_id: pid(1), action_slug: 'checkin_logged', points_awarded: 50, reason: 'متابعة مع: هند العينة', reference_type: 'checkin', reference_id: 'iv2', period_month: period, metadata: null, created_by: null, created_at: daysAgo(6) },
  { id: 'pt5', member_id: pid(1), action_slug: 'certificate_approved', points_awarded: 75, reason: 'شهادة: مقدمة في التصميم ثلاثي الأبعاد', reference_type: 'certificate', reference_id: 'ce1', period_month: period, metadata: null, created_by: uid(10), created_at: daysAgo(4) },
  { id: 'pt6', member_id: pid(1), action_slug: 'daily_login', points_awarded: 10, reason: 'تسجيل الدخول اليومي', reference_type: 'login', reference_id: 'l1', period_month: period, metadata: null, created_by: null, created_at: daysAgo(0, -1) },
  { id: 'pt7', member_id: pid(1), action_slug: 'daily_login', points_awarded: 10, reason: 'تسجيل الدخول اليومي', reference_type: 'login', reference_id: 'l2', period_month: period, metadata: null, created_by: null, created_at: daysAgo(1) },
  { id: 'pt8', member_id: pid(2), action_slug: 'checkin_logged', points_awarded: 150, reason: 'ثلاث متابعات موثقة', reference_type: 'checkin', reference_id: 'iv9', period_month: period, metadata: null, created_by: null, created_at: daysAgo(15) },
  { id: 'pt9', member_id: pid(3), action_slug: 'challenges_track_entry', points_awarded: 500, reason: 'الانضمام لمسار التحديات', reference_type: 'track', reference_id: 'x', period_month: period, metadata: null, created_by: null, created_at: daysAgo(20) },
  { id: 'pt10', member_id: pid(4), action_slug: 'profile_completed', points_awarded: 100, reason: 'إكمال الملف', reference_type: 'profile', reference_id: pid(4), period_month: period, metadata: null, created_by: null, created_at: daysAgo(10) },
];

export const checkin_logs = [
  { id: 'iv1', member_id: pid(1), counterpart: 'أمير العينة', checkin_date: daysAgo(9), checkin_type: 'online', notes: 'مراجعة المسودة الأولى لمخطط القاعة.', proof_url: 'attachments/proof-iv1.pdf', points_awarded: 50, created_at: daysAgo(9) },
  { id: 'iv2', member_id: pid(1), counterpart: 'هند العينة', checkin_date: daysAgo(6), checkin_type: 'in_person', notes: 'متابعة أسبوعية: توزيع الوقت بين الملصقات والمخطط.', proof_url: 'attachments/proof-iv2.pdf', points_awarded: 50, created_at: daysAgo(6) },
];

export const certificates = [
  { id: 'ce1', member_id: pid(1), certificate_name: 'مقدمة في التصميم ثلاثي الأبعاد', issuing_organization: 'أكاديمية المستقبل', issue_date: daysAgo(8), certificate_url: 'attachments/ce1.pdf', status: 'approved', approved_at: daysAgo(4), approved_by: uid(10), rejection_reason: null, points_awarded: 75, created_at: daysAgo(7), updated_at: daysAgo(4) },
  { id: 'ce2', member_id: pid(1), certificate_name: 'سلامة آلة القص بالليزر', issuing_organization: 'أكاديمية المستقبل', issue_date: daysAgo(1), certificate_url: 'attachments/ce2.pdf', status: 'pending', approved_at: null, approved_by: null, rejection_reason: null, points_awarded: null, created_at: daysAgo(0, -2), updated_at: daysAgo(0, -2) },
];

export const track_preferences = [
  { id: 'tp1', member_id: pid(1), track: 'group_projects', priority: 1, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(28), status: 'active', created_at: daysAgo(28) },
  { id: 'tp2', member_id: pid(1), track: 'tasks', priority: 2, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(28), status: 'active', created_at: daysAgo(28) },
  { id: 'tp3', member_id: pid(2), track: 'group_projects', priority: 1, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(30), status: 'active', created_at: daysAgo(30) },
  { id: 'tp4', member_id: pid(3), track: 'challenges', priority: 1, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(20), status: 'active', created_at: daysAgo(20) },
  { id: 'tp5', member_id: pid(4), track: 'learning_circles', priority: 1, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(10), status: 'active', created_at: daysAgo(10) },
  { id: 'tp6', member_id: pid(5), track: 'workshops', priority: 1, is_eligible: true, eligibility_reason: null, applied_at: daysAgo(8), status: 'active', created_at: daysAgo(8) },
];

export const development_plans = [
  {
    id: 'dp1', member_id: pid(1), version: 2, learning_goal: 'قياس فريق التصميم للعرض',
    generated_at: daysAgo(3), created_at: daysAgo(3),
    plan_content: `## خطتي — الإصدار ٢

### ١. أين أنا الآن
أعمل على ملصقات المعروضات ومخطط القاعة للعرض العام، وأشارك في مسار المشاريع الجماعية. أتقن أساسيات التصميم وأتعلم التصميم ثلاثي الأبعاد.

### ٢. ما ينقصني
- طباعة الإنتاج: فهم المقاسات والخامات والملفات الجاهزة للطباعة.
- قيادة فريق صغير: توزيع المهام ومتابعة التسليمات.
- الأدوات الرقمية: أتمتة توليد الملصقات من جدول الأسماء.

### ٣. أهدافي
- أسابيع ١–٣: إنهاء ملصقات المعروضات واعتمادها من مسؤول المهام.
- أسابيع ٤–٨: قيادة فريق من ثلاثة أعضاء لركن الورش في العرض.
- بحلول نهاية الموسم: تسليم مخطط القاعة النهائي وجدول الجلسات.

### ٤. ما سأتعلمه
- ورشة «الطباعة للمعارض» — أكاديمية المستقبل (جلستان).
- دورة قصيرة في الأدوات الرقمية للتصميم (أسبوعان).
- جلسة إرشاد شهرية مع منسّقي.

### ٥. مهام عملية
- مهمة «جهّز ملصقات المعروضات» (متاحة الآن).
- مهمة «مسودة مخطط قاعة العرض» (قيد العمل).
- جمع المشاركات لركن الورش مع نورة.

### ٦. كيف أعرف أنني نجحت
- ثلاث مهام معتمدة بتقييم ٤ نجوم أو أكثر.
- ورشة مكتملة بشهادة معتمدة.
- خطة العرض النهائية معتمدة من مسؤول المهام قبل أسبوعين من الافتتاح.`,
  },
  { id: 'dp2', member_id: pid(1), version: 1, learning_goal: null, generated_at: daysAgo(20), created_at: daysAgo(20), plan_content: '## خطتي — الإصدار ١\n\nنسخة أولية قبل تحديد هدف التعلّم. راجع الإصدار ٢ للخطة المحدّثة.' },
];

export const invitations = members.map((m, i) => ({
  id: `in${i + 1}`, member_id: m.id, token: `demo-token-${i + 1}`, status: m.status === 'invited' ? (i % 2 ? 'sent' : 'pending') : 'joined',
  sent_at: m.status === 'invited' && i % 2 ? daysAgo(2) : daysAgo(35 - i), opened_at: m.status === 'invited' ? null : daysAgo(33 - i), joined_at: m.status === 'invited' ? null : daysAgo(32 - i),
  expires_at: daysAhead(5), resend_count: i % 2, last_resent_at: i % 2 ? daysAgo(1) : null, created_at: daysAgo(40),
}));

export const task_lead_invitations = [
  { id: 'mi1', email: 'amir.sample@example.test', name: 'أمير العينة', intended_role: 'task_lead', token: 'demo-lead-token', status: 'joined', created_by: uid(10), expires_at: daysAhead(7), joined_at: daysAgo(60), created_at: daysAgo(61) },
];

export const cost_settings = [
  { id: 'cs1', setting_key: 'points_per_hour', setting_value: '150', description: 'نقاط كل ساعة مهمة معتمدة', updated_by: uid(10), created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'cs2', setting_key: 'weekly_target', setting_value: '60', description: 'الهدف الأسبوعي للنقاط', updated_by: uid(10), created_at: daysAgo(90), updated_at: daysAgo(90) },
  { id: 'cs3', setting_key: 'currency', setting_value: 'USD', description: 'عملة ميزانية البرنامج', updated_by: uid(10), created_at: daysAgo(90), updated_at: daysAgo(90) },
];

export const cost_ledger = [
  { id: 'cl1', member_id: pid(1), cost_type: 'committed', amount: 400, currency: 'USD', category: 'مواد', description: 'طباعة الملصقات والأفيشات', incurred_at: daysAgo(20), created_by: uid(10), created_at: daysAgo(20) },
  { id: 'cl2', member_id: pid(1), cost_type: 'activated', amount: 150, currency: 'USD', category: 'مواد', description: 'دفعة أولى للمطبعة', incurred_at: daysAgo(8), created_by: uid(10), created_at: daysAgo(8) },
  { id: 'cl3', member_id: pid(2), cost_type: 'activated', amount: 300, currency: 'USD', category: 'ورش', description: 'شرائط الإضاءة ومستلزماتها', incurred_at: daysAgo(12), created_by: uid(10), created_at: daysAgo(12) },
  { id: 'cl4', member_id: pid(3), cost_type: 'committed', amount: 500, currency: 'USD', category: 'فعاليات', description: 'جوائز السحب على الورش', incurred_at: daysAgo(20), created_by: uid(10), created_at: daysAgo(20) },
  { id: 'cl5', member_id: pid(4), cost_type: 'committed', amount: 200, currency: 'USD', category: 'تدريب', description: 'دورة الأدوات الرقمية', incurred_at: daysAgo(10), created_by: uid(10), created_at: daysAgo(10) },
];

export const app_settings = [
  { id: 'as1', setting_key: 'weekly_target', setting_value: '60', description: 'الهدف الأسبوعي للنقاط', updated_by: null, updated_at: daysAgo(90) },
  { id: 'as2', setting_key: 'popup_enabled', setting_value: 'false', description: 'نافذة ترحيبية', updated_by: null, updated_at: daysAgo(90) },
  { id: 'as3', setting_key: 'popup_title', setting_value: '', description: null, updated_by: null, updated_at: daysAgo(90) },
  { id: 'as4', setting_key: 'popup_content', setting_value: '', description: null, updated_by: null, updated_at: daysAgo(90) },
];

export const sessions = [
  { id: 'mk1', member_id: pid(1), scheduled_at: daysAhead(4), status: 'scheduled', completed_at: null, host_notes: null, booking_link_clicked_at: daysAgo(1), created_at: daysAgo(1), updated_at: daysAgo(1) },
];

export const activity_events = members.filter((m) => m.user_id).flatMap((m, i) =>
  Array.from({ length: 2 }, (_, k) => ({ id: `ae${i}-${k}`, member_id: m.id, user_id: m.user_id, event_type: k === 0 ? 'login' : 'profile_update', event_data: {}, user_agent: null, ip_address: null, created_at: daysAgo(i < 4 ? k + 1 : 9 + k) })),
);

export const points_reset_log: unknown[] = [];
export const admin_notes = [{ id: 'an1', member_id: pid(1), note: 'متابعة أسبوعية مع المنسّقة (بيانات تجريبية).', is_private: true, created_by: uid(11), created_at: daysAgo(3), updated_at: daysAgo(3) }];
export const audit_log = [
  { id: 'al1', user_id: uid(10), action: 'IMPORT', entity_type: 'members', entity_id: 'program-demo', old_data: null, new_data: { rows: 8 }, ip_address: null, user_agent: null, created_at: daysAgo(40) },
  { id: 'al2', user_id: uid(10), action: 'EXPORT', entity_type: 'members', entity_id: 'members', old_data: null, new_data: {}, ip_address: null, user_agent: null, created_at: daysAgo(5) },
];
export const notification_log: unknown[] = [];
