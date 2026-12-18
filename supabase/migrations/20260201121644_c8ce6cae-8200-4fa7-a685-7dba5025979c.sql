-- Fix PUBLIC_DATA_EXPOSURE issues by restricting public read access to authenticated users only

-- 1. Fix tasks - restrict to authenticated users only (CRITICAL)
DROP POLICY IF EXISTS "Members can view available or own tasks" ON public.tasks;
CREATE POLICY "Authenticated users can view available or own tasks"
ON public.tasks FOR SELECT
TO authenticated
USING (
  (status = 'available'::text)
  OR (member_id = get_member_id(auth.uid()))
  OR is_admin(auth.uid())
  OR is_task_lead(auth.uid())
);

-- 2. Fix app_settings - restrict to authenticated users only
DROP POLICY IF EXISTS "Everyone can read settings" ON public.app_settings;
CREATE POLICY "Authenticated users can read settings"
ON public.app_settings FOR SELECT
TO authenticated
USING (true);

-- 3. Fix cost_settings - restrict to authenticated users only
DROP POLICY IF EXISTS "Anyone can view cost settings" ON public.cost_settings;
CREATE POLICY "Authenticated users can view cost settings"
ON public.cost_settings FOR SELECT
TO authenticated
USING (true);

-- 4. Fix point_rules - restrict to authenticated users only
DROP POLICY IF EXISTS "Anyone can view active point rules" ON public.point_rules;
CREATE POLICY "Authenticated users can view active point rules"
ON public.point_rules FOR SELECT
TO authenticated
USING (is_active = true);

-- 5. Fix task_categories - restrict to authenticated users only
DROP POLICY IF EXISTS "Anyone can view task categories" ON public.task_categories;
CREATE POLICY "Authenticated users can view task categories"
ON public.task_categories FOR SELECT
TO authenticated
USING (true);
