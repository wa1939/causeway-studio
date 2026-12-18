/** Arabic labels for task statuses and built-in category slugs. Unknown values pass through unchanged. */

export const TASK_STATUS_LABELS: Record<string, string> = {
  available: 'متاحة',
  claimed: 'محجوزة',
  in_progress: 'قيد العمل',
  submitted: 'مُسلَّمة',
  approved: 'معتمدة',
  rejected: 'مُعادة',
  cancelled: 'ملغاة',
};

export const taskStatusLabel = (status: string): string => TASK_STATUS_LABELS[status] ?? status;

export const CATEGORY_LABELS: Record<string, string> = {
  design: 'التصميم',
  software: 'البرمجة',
  media: 'الإعلام',
  electronics: 'الإلكترونيات',
  business: 'الأعمال',
  writing: 'الكتابة',
  photography: 'التصوير',
  marketing: 'التسويق',
  data: 'البيانات',
  engineering: 'الهندسة',
};

export interface CategoryLike { slug?: string | null; name_en?: string | null; name_ar?: string | null }

const slugOf = (name?: string | null) => (name ?? '').toLowerCase().replace(/\s+/g, '_');

/** Built-in slugs get Arabic labels even before categories load; custom categories keep their own name. */
export function categoryLabel(slug?: string | null, categories?: CategoryLike[]): string {
  if (!slug) return 'مهمة';
  const row = categories?.find((c) => (c.slug ?? slugOf(c.name_en)) === slug);
  return CATEGORY_LABELS[slug] ?? row?.name_ar ?? row?.name_en ?? slug;
}
