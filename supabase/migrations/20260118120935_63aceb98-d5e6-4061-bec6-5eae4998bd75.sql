-- Fix the overly permissive RLS policy on point_transactions
DROP POLICY IF EXISTS "System can insert transactions" ON public.point_transactions;

-- Replace with a proper policy that allows authenticated users to insert their own transactions
CREATE POLICY "Authenticated users can insert transactions" ON public.point_transactions
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND
    (member_id = get_member_id(auth.uid()) OR is_admin(auth.uid()))
  );
