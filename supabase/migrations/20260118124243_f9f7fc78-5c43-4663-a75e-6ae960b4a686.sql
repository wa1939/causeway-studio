-- Create is_task_lead function
CREATE OR REPLACE FUNCTION public.is_task_lead(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'task_lead')
$$;

-- Update RLS policies for tasks to allow task_leads
DROP POLICY IF EXISTS "Admins can manage all task tasks" ON public.tasks;
CREATE POLICY "Admins and task_leads can manage all task tasks"
ON public.tasks
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()) OR public.is_task_lead(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()) OR public.is_task_lead(auth.uid()));

-- Allow task_leads to view task categories
DROP POLICY IF EXISTS "Admins can manage task categories" ON public.task_categories;
CREATE POLICY "Admins and task_leads can manage task categories"
ON public.task_categories
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()) OR public.is_task_lead(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()) OR public.is_task_lead(auth.uid()));
