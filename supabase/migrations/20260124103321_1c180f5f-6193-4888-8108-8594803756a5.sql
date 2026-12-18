-- Fix: Allow task_leads to award points when approving tasks
CREATE OR REPLACE FUNCTION public.award_points(_member_id uuid, _action_slug text, _reason text, _reference_id uuid DEFAULT NULL::uuid, _reference_type text DEFAULT NULL::text, _override_points integer DEFAULT NULL::integer, _metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _points INTEGER;
  _rule RECORD;
BEGIN
  -- SECURITY: Verify caller owns the member OR is admin OR is task_lead
  IF NOT EXISTS (
    SELECT 1 FROM public.members
    WHERE id = _member_id
    AND (user_id = auth.uid() OR public.is_admin(auth.uid()) OR public.is_task_lead(auth.uid()))
  ) THEN
    RAISE EXCEPTION 'Unauthorized: cannot award points to this member';
  END IF;

  -- Get the point rule
  SELECT * INTO _rule FROM point_rules WHERE action_slug = _action_slug AND is_active = true;

  IF _rule IS NULL THEN
    RAISE EXCEPTION 'Point rule not found: %', _action_slug;
  END IF;

  -- Use override points if provided (for dynamic calculations), otherwise use rule value
  _points := COALESCE(_override_points, _rule.points_value);

  -- Insert transaction record
  INSERT INTO point_transactions (member_id, action_slug, points_awarded, reason, reference_id, reference_type, metadata, created_by)
  VALUES (_member_id, _action_slug, _points, _reason, _reference_id, _reference_type, _metadata, auth.uid());

  RETURN _points;
END;
$function$;
