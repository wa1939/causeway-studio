-- =====================================================
-- SECURITY FIX: Comprehensive security hardening
-- =====================================================

-- 1. Make Attachments bucket private
UPDATE storage.buckets
SET public = false
WHERE id = 'attachments';

-- Drop all existing Attachment policies to start fresh
DROP POLICY IF EXISTS "Attachments are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Members can view own Attachment" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view all Attachments" ON storage.objects;
DROP POLICY IF EXISTS "Account task_leads can view assigned Attachments" ON storage.objects;

-- Create secure Attachment access policies
CREATE POLICY "Members can view own Attachment"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'attachments'
  AND (storage.foldername(name))[1] = (
    SELECT id::text FROM public.members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Admins can view all Attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'attachments'
  AND public.is_admin(auth.uid())
);

CREATE POLICY "Account task_leads can view assigned Attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'attachments'
  AND public.is_coordinator(auth.uid())
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT id FROM public.members
    WHERE auth.uid() = ANY(coordinator_ids)
  )
);

-- 2. Fix SECURITY DEFINER functions with ownership checks

-- Fix award_points to require ownership or admin
CREATE OR REPLACE FUNCTION public.award_points(
  _member_id uuid,
  _action_slug text,
  _reason text,
  _reference_id uuid DEFAULT NULL::uuid,
  _reference_type text DEFAULT NULL::text,
  _override_points integer DEFAULT NULL::integer,
  _metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _points INTEGER;
  _rule RECORD;
BEGIN
  -- SECURITY: Verify caller owns the member OR is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.members
    WHERE id = _member_id
    AND (user_id = auth.uid() OR public.is_admin(auth.uid()))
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
$$;

-- Fix calculate_profile_completion to require ownership or admin
CREATE OR REPLACE FUNCTION public.calculate_profile_completion(_member_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  completion INTEGER := 0;
  p RECORD;
BEGIN
  -- SECURITY: Verify caller owns the member OR is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.members
    WHERE id = _member_id
    AND (user_id = auth.uid() OR public.is_admin(auth.uid()))
  ) THEN
    RAISE EXCEPTION 'Unauthorized: cannot update this member';
  END IF;

  SELECT * INTO p FROM public.members WHERE id = _member_id;

  IF p IS NULL THEN RETURN 0; END IF;

  -- Basic info (30%)
  IF p.name_ar IS NOT NULL THEN completion := completion + 10; END IF;
  IF p.email IS NOT NULL THEN completion := completion + 10; END IF;
  IF p.phone IS NOT NULL THEN completion := completion + 10; END IF;

  -- Attachment (30%)
  IF p.attachment_url IS NOT NULL THEN completion := completion + 30; END IF;

  -- Skills & Experience (20%)
  IF p.skills IS NOT NULL AND array_length(p.skills, 1) > 0 THEN completion := completion + 10; END IF;
  IF p.bio IS NOT NULL THEN completion := completion + 10; END IF;

  -- Track selection (20%)
  IF EXISTS (SELECT 1 FROM public.track_preferences WHERE member_id = _member_id) THEN
    completion := completion + 20;
  END IF;

  -- Update the member
  UPDATE public.members SET profile_completion_percent = completion WHERE id = _member_id;

  RETURN completion;
END;
$$;

-- Fix get_member_points to require ownership or admin
CREATE OR REPLACE FUNCTION public.get_member_points(_member_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.members
      WHERE id = _member_id
      AND (user_id = auth.uid() OR public.is_admin(auth.uid()))
    )
    THEN (
      SELECT COALESCE(SUM(points_awarded), 0)::INTEGER
      FROM point_transactions
      WHERE member_id = _member_id
    )
    ELSE 0
  END;
$$;

-- 3. Fix task_lead_invitations: Replace public SELECT with secure function
DROP POLICY IF EXISTS "Anyone can view invitation by token" ON public.task_lead_invitations;

-- Create secure token validation function for task_lead invitations
CREATE OR REPLACE FUNCTION public.get_task_lead_invitation_by_token(_token TEXT)
RETURNS TABLE(
  id UUID,
  email TEXT,
  name TEXT,
  status TEXT,
  intended_role TEXT,
  expires_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    id,
    email,
    name,
    status,
    intended_role,
    expires_at
  FROM public.task_lead_invitations
  WHERE token = _token;
$$;

GRANT EXECUTE ON FUNCTION public.get_task_lead_invitation_by_token TO anon, authenticated;

-- 4. Fix invitations: Replace public SELECT with secure function
DROP POLICY IF EXISTS "Anyone can view invitations by token" ON public.invitations;

-- Create secure token validation function for member invitations
CREATE OR REPLACE FUNCTION public.get_invitation_by_token(_token TEXT)
RETURNS TABLE(
  id UUID,
  member_id UUID,
  status invitation_status,
  expires_at TIMESTAMPTZ,
  member_email TEXT,
  member_name_ar TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.member_id,
    i.status,
    i.expires_at,
    p.email,
    p.name_ar
  FROM public.invitations i
  JOIN public.members p ON p.id = i.member_id
  WHERE i.token = _token;
$$;

GRANT EXECUTE ON FUNCTION public.get_invitation_by_token TO anon, authenticated;

-- 5. Fix members: Remove overly permissive "via invitation" policy
DROP POLICY IF EXISTS "Anyone can view member via invitation" ON public.members;
