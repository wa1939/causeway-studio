-- Allow admins to insert new settings
CREATE POLICY "Only admins can insert settings"
ON public.app_settings
FOR INSERT
WITH CHECK (is_admin(auth.uid()));
