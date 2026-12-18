-- Fix the tasks SELECT policy to be more restrictive
-- TaskLeads should only see tasks they created (assigned_by = auth.uid())

DROP POLICY IF EXISTS "Authenticated users can view available or own tasks" ON public.tasks;

-- Refined SELECT policy:
-- 1. Members: see available tasks OR their own claimed/in-progress/submitted tasks
-- 2. TaskLeads: see tasks they created (assigned_by = auth.uid())
-- 3. Admins: see all tasks
CREATE POLICY "Scoped task visibility"
ON public.tasks FOR SELECT
TO authenticated
USING (
  -- Admins see everything
  is_admin(auth.uid())
  -- TaskLeads see only tasks they created
  OR (is_task_lead(auth.uid()) AND assigned_by = auth.uid())
  -- Members see available tasks
  OR (status = 'available'::text)
  -- Members see their own tasks (any status)
  OR (member_id = get_member_id(auth.uid()))
);
