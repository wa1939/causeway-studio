-- Create helper function is_coordinator
CREATE OR REPLACE FUNCTION public.is_coordinator(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'coordinator')
$$;

-- RLS policies for members - account task_leads can see members where their user_id is in coordinator_ids
CREATE POLICY "Account task_leads can view assigned members"
ON public.members
FOR SELECT
USING (
  is_coordinator(auth.uid())
  AND auth.uid() = ANY(coordinator_ids)
);

CREATE POLICY "Account task_leads can update assigned members"
ON public.members
FOR UPDATE
USING (
  is_coordinator(auth.uid())
  AND auth.uid() = ANY(coordinator_ids)
)
WITH CHECK (
  is_coordinator(auth.uid())
  AND auth.uid() = ANY(coordinator_ids)
);
