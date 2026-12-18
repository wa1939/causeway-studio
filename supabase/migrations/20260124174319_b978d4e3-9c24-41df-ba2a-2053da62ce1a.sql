-- Remove the problematic RLS policies that reference auth.users directly
-- These policies were blocking all access because anon can't query auth.users

DROP POLICY IF EXISTS "Users can link themselves by email" ON public.members;
DROP POLICY IF EXISTS "Users can view their unlinked member by email" ON public.members;
