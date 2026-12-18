-- Drop the existing constraint and recreate with all required status values
ALTER TABLE public.tasks DROP CONSTRAINT tasks_status_check;

ALTER TABLE public.tasks ADD CONSTRAINT tasks_status_check
CHECK (status = ANY (ARRAY['pending'::text, 'available'::text, 'claimed'::text, 'in_progress'::text, 'submitted'::text, 'approved'::text, 'rejected'::text]));
