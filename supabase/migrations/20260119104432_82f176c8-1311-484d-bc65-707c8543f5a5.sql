-- Allow anyone to read member data when joining from a valid invitation
-- This is needed for the registration flow where unauthenticated users validate their invitation
CREATE POLICY "Anyone can view member via invitation"
ON public.members
FOR SELECT
USING (
  id IN (SELECT member_id FROM public.invitations WHERE status != 'joined')
);
