-- Add role column to task_lead_invitations to support both task_lead and coordinator roles
ALTER TABLE public.task_lead_invitations
ADD COLUMN intended_role text NOT NULL DEFAULT 'task_lead' CHECK (intended_role IN ('task_lead', 'coordinator'));
