-- Allow users to link themselves to a member record by matching email
-- This is needed for first-time login when user_id is still NULL

CREATE POLICY "Users can link themselves by email"
ON public.members
FOR UPDATE
USING (
  user_id IS NULL
  AND LOWER(email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
)
WITH CHECK (
  LOWER(email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
  AND user_id = auth.uid()
);

-- Also allow users to view their unlinked member record by email (for initial lookup)
CREATE POLICY "Users can view their unlinked member by email"
ON public.members
FOR SELECT
USING (
  user_id IS NULL
  AND LOWER(email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
);
