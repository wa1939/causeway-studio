-- Fix the view to use SECURITY INVOKER (respects caller's RLS)
DROP VIEW IF EXISTS public.task_lead_invitations_safe;

CREATE VIEW public.task_lead_invitations_safe
WITH (security_invoker = true) AS
SELECT id, email, name, status, intended_role, created_at, created_by, joined_at, expires_at
FROM public.task_lead_invitations;

GRANT SELECT ON public.task_lead_invitations_safe TO authenticated;
