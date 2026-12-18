-- Add pending_coordinator_email column to members
ALTER TABLE public.members
ADD COLUMN IF NOT EXISTS pending_coordinator_email text;

-- Create function to auto-link members when account task_lead registers
CREATE OR REPLACE FUNCTION public.link_pending_members_to_coordinator()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id uuid;
  v_email text;
BEGIN
  -- Only run when status changes to 'joined' and role is coordinator
  IF NEW.status = 'joined' AND OLD.status != 'joined' AND NEW.intended_role = 'coordinator' THEN
    v_email := LOWER(NEW.email);

    -- Get the user_id from user_roles for this account task_lead
    SELECT ur.user_id INTO v_user_id
    FROM user_roles ur
    WHERE ur.role = 'coordinator'
    AND ur.user_id IN (
      SELECT user_id FROM members WHERE LOWER(email) = v_email
      UNION
      SELECT id FROM auth.users WHERE LOWER(email) = v_email
    )
    LIMIT 1;

    -- If we found the user_id, update all pending members
    IF v_user_id IS NOT NULL THEN
      UPDATE members
      SET
        coordinator_ids = array_append(COALESCE(coordinator_ids, ARRAY[]::uuid[]), v_user_id),
        primary_coordinator = COALESCE(primary_coordinator, v_user_id),
        pending_coordinator_email = NULL
      WHERE LOWER(pending_coordinator_email) = v_email
      AND (coordinator_ids IS NULL OR NOT (v_user_id = ANY(coordinator_ids)));
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger on task_lead_invitations
DROP TRIGGER IF EXISTS trigger_link_pending_members ON task_lead_invitations;
CREATE TRIGGER trigger_link_pending_members
  AFTER UPDATE ON task_lead_invitations
  FOR EACH ROW
  EXECUTE FUNCTION link_pending_members_to_coordinator();
