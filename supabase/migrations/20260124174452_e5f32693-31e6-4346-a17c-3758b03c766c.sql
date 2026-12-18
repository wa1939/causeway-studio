-- Create a SECURITY DEFINER function to allow members to link themselves
-- This bypasses RLS safely by validating email match internally

CREATE OR REPLACE FUNCTION public.link_member_by_email()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id UUID;
  _user_email TEXT;
  _member_id UUID;
  _member RECORD;
BEGIN
  -- Get the current user's ID and email
  _user_id := auth.uid();

  IF _user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  -- Get user email from auth.users
  SELECT email INTO _user_email FROM auth.users WHERE id = _user_id;

  IF _user_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User email not found');
  END IF;

  -- Find member by email that doesn't have a user_id yet
  SELECT id, status INTO _member
  FROM public.members
  WHERE LOWER(email) = LOWER(_user_email)
    AND user_id IS NULL
  LIMIT 1;

  IF _member.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No unlinked member found');
  END IF;

  _member_id := _member.id;

  -- Link the member
  UPDATE public.members
  SET user_id = _user_id,
      status = 'joined'
  WHERE id = _member_id;

  -- Ensure member role exists
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Update invitation status if exists
  UPDATE public.invitations
  SET status = 'joined',
      joined_at = now()
  WHERE member_id = _member_id
    AND status != 'joined';

  RETURN jsonb_build_object(
    'success', true,
    'member_id', _member_id,
    'status', 'joined'
  );
END;
$$;
