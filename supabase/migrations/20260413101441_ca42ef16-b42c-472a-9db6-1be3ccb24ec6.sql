-- ============================================
-- FIX 1: Restrict task_lead_invitations SELECT
-- Remove broad SELECT policy that exposes tokens
-- ============================================

DROP POLICY IF EXISTS "Authenticated users can view task_lead invitation details" ON public.task_lead_invitations;

-- Create a restricted view that excludes the token column
CREATE OR REPLACE VIEW public.task_lead_invitations_safe AS
SELECT id, email, name, status, intended_role, created_at, created_by, joined_at, expires_at
FROM public.task_lead_invitations;

-- Grant access to the view for authenticated users
GRANT SELECT ON public.task_lead_invitations_safe TO authenticated;

-- Add a narrow SELECT policy: authenticated users can only see joined invitations (no usable tokens)
-- This covers the use case where members need to resolve task_lead names from pending_task_lead_email
CREATE POLICY "Authenticated users can view joined task_lead invitations"
ON public.task_lead_invitations
FOR SELECT
TO authenticated
USING (status = 'joined');

-- ============================================
-- FIX 2: Remove direct INSERT on point_transactions for members
-- Points must go through award_points() RPC only
-- ============================================

DROP POLICY IF EXISTS "Authenticated users can insert transactions" ON public.point_transactions;

-- Only admins and task_leads can directly insert (award_points RPC uses SECURITY DEFINER and bypasses RLS)
CREATE POLICY "Only admins can directly insert transactions"
ON public.point_transactions
FOR INSERT
TO authenticated
WITH CHECK (is_admin(auth.uid()) OR is_task_lead(auth.uid()));
