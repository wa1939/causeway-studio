-- Allow account task_leads to view checkin logs for their assigned members
CREATE POLICY "Account task_leads can view checkin logs for assigned members"
  ON public.checkin_logs
  FOR SELECT
  USING (
    is_coordinator(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM members
      WHERE members.id = checkin_logs.member_id
        AND auth.uid() = ANY(members.coordinator_ids)
    )
  );
