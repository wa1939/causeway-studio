-- Drop the existing policy
DROP POLICY IF EXISTS "Scoped task visibility" ON public.tasks;

-- Create updated policy that includes account task_leads
CREATE POLICY "Scoped task visibility"
ON public.tasks
FOR SELECT
USING (
  is_admin(auth.uid())
  OR is_coordinator(auth.uid())
  OR (is_task_lead(auth.uid()) AND assigned_by = auth.uid())
  OR (status = 'available')
  OR (member_id = get_member_id(auth.uid()))
);
