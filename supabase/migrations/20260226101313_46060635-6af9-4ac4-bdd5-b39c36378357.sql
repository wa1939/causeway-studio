
-- Allow account task_leads to view ALL members (for "Show All" toggle)
CREATE POLICY "Account task_leads can view all members"
ON public.members FOR SELECT
USING (is_coordinator(auth.uid()));

-- Allow account task_leads to view all track preferences
CREATE POLICY "Account task_leads can view all track preferences"
ON public.track_preferences FOR SELECT
USING (is_coordinator(auth.uid()));

-- Allow account task_leads to view all point transactions
CREATE POLICY "Account task_leads can view all point transactions"
ON public.point_transactions FOR SELECT
USING (is_coordinator(auth.uid()));
