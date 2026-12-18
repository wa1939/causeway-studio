-- Fix: Auto-assign role when task_lead invitation is created for an existing user
-- This prevents the issue where users with existing accounts don't get their roles assigned

CREATE OR REPLACE FUNCTION public.auto_assign_role_for_existing_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_user_id UUID;
BEGIN
  -- Only run on INSERT of new invitations
  IF TG_OP = 'INSERT' THEN
    -- Check if a user with this email already exists
    SELECT id INTO existing_user_id
    FROM auth.users
    WHERE LOWER(email) = LOWER(NEW.email)
    LIMIT 1;

    IF existing_user_id IS NOT NULL THEN
      -- User already exists, assign the role directly
      INSERT INTO public.user_roles (user_id, role)
      VALUES (existing_user_id, NEW.intended_role::app_role)
      ON CONFLICT (user_id, role) DO NOTHING;

      -- Mark invitation as joined since user already exists
      NEW.status := 'joined';
      NEW.joined_at := now();

      RAISE LOG 'Auto-assigned role % to existing user % for invitation %',
        NEW.intended_role, existing_user_id, NEW.id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger to run before insert
DROP TRIGGER IF EXISTS trigger_auto_assign_role_for_existing_user ON public.task_lead_invitations;
CREATE TRIGGER trigger_auto_assign_role_for_existing_user
  BEFORE INSERT ON public.task_lead_invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_assign_role_for_existing_user();
