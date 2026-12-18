/** Pure "what should I do next" selection for the member home page — covered by scripts/test-roles.mjs. */

export interface NextTaskLike {
  title: string;
  status: string;
}

export interface NextAction {
  label: string;
  href: string;
  text: string;
}

export const NO_TASKS_TEXT = 'لا توجد مهام متاحة حاليًا. تصفّح المسارات لاختيار نشاط آخر.';

/**
 * Priority: finish what is in progress → start what is claimed → follow up a submission →
 * claim an open task → complete the profile (only when nothing is in flight) → choose a track.
 */
export function pickNextAction(input: { myTasks: NextTaskLike[]; availableTasks: NextTaskLike[]; profilePercent: number }): NextAction {
  const mine = input.myTasks ?? [];
  const inProgress = mine.find((t) => t.status === 'in_progress');
  const claimed = mine.find((t) => t.status === 'claimed');
  const submitted = mine.find((t) => t.status === 'submitted');
  if (inProgress) return { label: 'أرسل للمراجعة', href: '/member/tasks', text: `مهمة قيد العمل: ${inProgress.title}` };
  if (claimed) return { label: 'ابدأ المهمة', href: '/member/tasks', text: `مهام محجوزة جاهزة للبدء: ${claimed.title}` };
  if (submitted) return { label: 'متابعة التسليم', href: '/member/tasks', text: `بانتظار المراجعة: ${submitted.title}` };
  const open = (input.availableTasks ?? [])[0];
  if (open) return { label: 'ابدأ المهمة', href: '/member/tasks', text: `مهمة متاحة: ${open.title}` };
  if (!mine.length && (input.profilePercent ?? 0) < 70) return { label: 'أكمل ملفك', href: '/member/profile', text: 'أكمل ملفك لتظهر لك المهام المناسبة.' };
  return { label: 'اختر مسارًا', href: '/member/tracks', text: NO_TASKS_TEXT };
}
