-- Fix overly permissive audit_log INSERT policy
-- Replace WITH CHECK (true) with proper validation

DROP POLICY IF EXISTS "System can insert audit log" ON public.audit_log;

-- Only allow authenticated users to insert their own audit entries
CREATE POLICY "Users can insert their own audit entries"
  ON public.audit_log FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
