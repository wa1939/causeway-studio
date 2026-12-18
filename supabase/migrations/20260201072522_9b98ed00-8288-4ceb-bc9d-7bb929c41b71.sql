
-- Add pending_task_lead_email column to store email until task_lead registers
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS pending_task_lead_email text;

-- Create trigger to link tasks when task_lead registers
CREATE OR REPLACE FUNCTION public.link_tasks_to_registered_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  task_lead_user_id UUID;
BEGIN
  -- Only run when status changes to 'joined'
  IF NEW.status = 'joined' AND OLD.status != 'joined' THEN
    -- Get the user_id for this email from auth.users
    SELECT id INTO task_lead_user_id
    FROM auth.users
    WHERE LOWER(email) = LOWER(NEW.email)
    LIMIT 1;

    IF task_lead_user_id IS NOT NULL THEN
      -- Update all tasks with matching pending_task_lead_email
      UPDATE public.tasks
      SET
        assigned_by = task_lead_user_id,
        pending_task_lead_email = NULL
      WHERE LOWER(pending_task_lead_email) = LOWER(NEW.email);

      RAISE LOG 'Linked tasks with pending email % to task_lead %', NEW.email, task_lead_user_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger on task_lead_invitations
DROP TRIGGER IF EXISTS link_tasks_on_task_lead_registration ON public.task_lead_invitations;
CREATE TRIGGER link_tasks_on_task_lead_registration
  AFTER UPDATE ON public.task_lead_invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.link_tasks_to_registered_manager();
