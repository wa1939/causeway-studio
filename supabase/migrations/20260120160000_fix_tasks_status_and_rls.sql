-- Align tasks status values with application usage and task pool model
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE public.tasks
  ALTER COLUMN status SET DEFAULT 'available';

ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_status_check
  CHECK (status IN ('available', 'claimed', 'in_progress', 'submitted', 'approved', 'rejected'));

COMMENT ON COLUMN public.tasks.status IS 'available, claimed, in_progress, submitted, approved, rejected';

-- Normalize legacy statuses to the new default
UPDATE public.tasks SET status = 'available' WHERE status = 'pending';

-- Normalize legacy category values that stored task_categories.id (uuid) to the slug used in the UI
UPDATE public.tasks t
SET category = lower(replace(jf.name_en, ' ', '_'))
FROM public.task_categories jf
WHERE t.category = jf.id::text;

-- RLS: allow invited users to fetch and claim their member record by email when user_id is still NULL
CREATE POLICY "Invited user can view own member by email"
ON public.members
FOR SELECT
TO authenticated
USING (
  user_id IS NULL
  AND email = auth.email()
);

CREATE POLICY "Invited user can claim member by email"
ON public.members
FOR UPDATE
TO authenticated
USING (
  user_id IS NULL
  AND email = auth.email()
)
WITH CHECK (
  user_id = auth.uid()
);

-- RLS: allow member to update their own invitation status (opened/joined) based on email/user linkage
CREATE POLICY "Member can update their invitation"
ON public.invitations
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.members p
    WHERE p.id = member_id
      AND (
        p.user_id = auth.uid()
        OR (p.user_id IS NULL AND p.email = auth.email())
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.members p
    WHERE p.id = member_id
      AND (
        p.user_id = auth.uid()
        OR (p.user_id IS NULL AND p.email = auth.email())
      )
  )
);
