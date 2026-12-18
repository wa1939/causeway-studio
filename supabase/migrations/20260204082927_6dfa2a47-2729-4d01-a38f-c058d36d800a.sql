-- Drop the existing member update policy
DROP POLICY IF EXISTS "Members can claim available tasks" ON tasks;

-- Create updated policy that allows both claiming and withdrawing
CREATE POLICY "Members can claim or withdraw tasks" ON tasks
FOR UPDATE
USING (
  -- Can claim available tasks OR update their own claimed/in_progress tasks
  ((status = 'available' AND member_id IS NULL) OR
   (member_id = get_member_id(auth.uid()) AND status IN ('claimed', 'in_progress', 'submitted')))
)
WITH CHECK (
  -- Check: either claiming (setting member_id to self) OR withdrawing (setting to null and available)
  (member_id = get_member_id(auth.uid())) OR
  (member_id IS NULL AND status = 'available')
);
