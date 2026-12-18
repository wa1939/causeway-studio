-- Drop the existing INSERT policy
DROP POLICY IF EXISTS "Members can insert their own events" ON public.activity_events;

-- Create a more restrictive INSERT policy that validates both user_id AND member_id
CREATE POLICY "Members can insert validated events"
ON public.activity_events
FOR INSERT
WITH CHECK (
  -- Must be authenticated
  auth.uid() IS NOT NULL
  AND
  -- user_id must match the authenticated user
  user_id = auth.uid()
  AND
  -- If member_id is provided, it must match the user's member record
  (
    member_id IS NULL
    OR member_id = get_member_id(auth.uid())
  )
);
