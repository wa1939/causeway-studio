
-- Allow account task_leads to insert admin notes for their assigned members
CREATE POLICY "Account task_leads can insert notes for assigned members"
ON public.admin_notes
FOR INSERT
WITH CHECK (
  is_coordinator(auth.uid()) AND
  created_by = auth.uid() AND
  EXISTS (
    SELECT 1 FROM public.members
    WHERE id = member_id
    AND auth.uid() = ANY(coordinator_ids)
  )
);

-- Allow account task_leads to view notes for their assigned members
CREATE POLICY "Account task_leads can view notes for assigned members"
ON public.admin_notes
FOR SELECT
USING (
  is_coordinator(auth.uid()) AND
  EXISTS (
    SELECT 1 FROM public.members
    WHERE id = member_id
    AND auth.uid() = ANY(coordinator_ids)
  )
);
