-- Create trigger function to auto-link members when account task_lead registers
CREATE OR REPLACE FUNCTION public.link_pending_members_to_coordinator()
RETURNS TRIGGER AS $$
DECLARE
  task_lead_user_id UUID;
BEGIN
  -- Only run when status changes to 'joined' and role is coordinator
  IF NEW.status = 'joined' AND OLD.status != 'joined' AND NEW.intended_role = 'coordinator' THEN
    -- Get the user_id for this email from auth.users
    SELECT id INTO task_lead_user_id
    FROM auth.users
    WHERE LOWER(email) = LOWER(NEW.email)
    LIMIT 1;

    IF task_lead_user_id IS NOT NULL THEN
      -- Update all members with matching pending_coordinator_email
      UPDATE public.members
      SET
        coordinator_ids = CASE
          WHEN coordinator_ids IS NULL OR array_length(coordinator_ids, 1) IS NULL THEN ARRAY[task_lead_user_id]
          WHEN NOT (task_lead_user_id = ANY(coordinator_ids)) THEN array_append(coordinator_ids, task_lead_user_id)
          ELSE coordinator_ids
        END,
        primary_coordinator = COALESCE(primary_coordinator, task_lead_user_id),
        pending_coordinator_email = NULL
      WHERE LOWER(pending_coordinator_email) = LOWER(NEW.email);

      RAISE LOG 'Linked members with pending email % to account task_lead %', NEW.email, task_lead_user_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger on task_lead_invitations table
DROP TRIGGER IF EXISTS trigger_link_pending_members ON public.task_lead_invitations;

CREATE TRIGGER trigger_link_pending_members
  AFTER UPDATE ON public.task_lead_invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.link_pending_members_to_coordinator();
