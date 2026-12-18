-- Modify tasks to be a task pool system
ALTER TABLE public.tasks
  ALTER COLUMN member_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS requirements text,
  ADD COLUMN IF NOT EXISTS deadline date,
  ADD COLUMN IF NOT EXISTS support_document_url text,
  ADD COLUMN IF NOT EXISTS task_lead_rating integer CHECK (task_lead_rating >= 1 AND task_lead_rating <= 5),
  ADD COLUMN IF NOT EXISTS rating_notes text,
  ADD COLUMN IF NOT EXISTS claimed_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS max_members integer DEFAULT 1;

-- Update status to include new states
COMMENT ON COLUMN public.tasks.status IS 'available, claimed, in_progress, submitted, approved, rejected';

-- Update RLS policies for task pool
DROP POLICY IF EXISTS "Admins can manage all tasks" ON public.tasks;
DROP POLICY IF EXISTS "Members can view their own tasks" ON public.tasks;
DROP POLICY IF EXISTS "Members can update their own tasks" ON public.tasks;

-- Admins/TaskLeads can do everything
CREATE POLICY "Admins can manage all tasks"
ON public.tasks FOR ALL
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- All members can view available tasks (not claimed) or their own claimed tasks
CREATE POLICY "Members can view available or own tasks"
ON public.tasks FOR SELECT
USING (
  status = 'available'
  OR member_id = get_member_id(auth.uid())
  OR is_admin(auth.uid())
);

-- Members can claim available tasks
CREATE POLICY "Members can claim available tasks"
ON public.tasks FOR UPDATE
USING (
  (status = 'available' AND member_id IS NULL)
  OR member_id = get_member_id(auth.uid())
)
WITH CHECK (
  member_id = get_member_id(auth.uid())
);

-- Create task_categories reference table
CREATE TABLE IF NOT EXISTS public.task_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  name_en text NOT NULL,
  icon text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.task_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view task categories"
ON public.task_categories FOR SELECT
USING (true);

CREATE POLICY "Admins can manage task categories"
ON public.task_categories FOR ALL
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Insert default task categories
INSERT INTO public.task_categories (name_ar, name_en, icon) VALUES
  ('تنظيم الفعاليات', 'Event Production', 'Users'),
  ('التصميم', 'Design', 'Palette'),
  ('تطوير التطبيقات', 'App Development', 'Code'),
  ('التسويق', 'Marketing', 'Megaphone'),
  ('المالية', 'Finance', 'Calculator'),
  ('العمليات', 'Operations', 'Settings'),
  ('خدمة العملاء', 'Customer Service', 'Headphones'),
  ('إدارة المشاريع', 'Project Management', 'ClipboardList'),
  ('تحليل البيانات', 'Data Analysis', 'BarChart'),
  ('عام', 'General', 'Briefcase')
ON CONFLICT DO NOTHING;
