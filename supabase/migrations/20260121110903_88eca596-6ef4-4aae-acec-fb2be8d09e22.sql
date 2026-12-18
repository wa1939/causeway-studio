-- 1. Add coordinator to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'coordinator';

-- 2. Add coordinator_ids and primary_coordinator columns to members
ALTER TABLE public.members
ADD COLUMN IF NOT EXISTS coordinator_ids uuid[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS primary_coordinator uuid;

-- 3. Create an index for efficient queries on coordinator_ids
CREATE INDEX IF NOT EXISTS idx_members_coordinator_ids ON public.members USING GIN (coordinator_ids);
