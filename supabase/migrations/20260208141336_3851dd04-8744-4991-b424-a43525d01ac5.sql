-- Allow authenticated users to read task_lead invitation details (name, email, status)
-- This is needed so members can see task_lead contact info for tasks
CREATE POLICY "Authenticated users can view task_lead invitation details"
ON public.task_lead_invitations
FOR SELECT
TO authenticated
USING (true);
