-- Add 'task_lead' to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'task_lead';
