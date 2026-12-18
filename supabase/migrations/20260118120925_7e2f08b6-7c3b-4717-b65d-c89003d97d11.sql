-- Create point_rules table for managing point values
CREATE TABLE public.point_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  action_slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  display_name_ar TEXT NOT NULL,
  points_value INTEGER NOT NULL DEFAULT 0,
  is_dynamic BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create point_transactions table for logging all point awards
CREATE TABLE public.point_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  action_slug TEXT NOT NULL,
  points_awarded INTEGER NOT NULL,
  reason TEXT NOT NULL,
  reference_id UUID,
  reference_type TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID
);

-- Create certificates table for educational actions
CREATE TABLE public.certificates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  certificate_name TEXT NOT NULL,
  issuing_organization TEXT,
  certificate_url TEXT NOT NULL,
  issue_date DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  approved_by UUID,
  approved_at TIMESTAMP WITH TIME ZONE,
  points_awarded INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create checkin_logs table for tracking checkins
CREATE TABLE public.checkin_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  counterpart TEXT NOT NULL,
  checkin_date DATE NOT NULL,
  checkin_type TEXT NOT NULL CHECK (checkin_type IN ('online', 'in_person', 'message')),
  proof_url TEXT,
  notes TEXT,
  points_awarded INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create tasks table for dynamic task management
CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  estimated_hours NUMERIC(5,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'submitted', 'approved', 'rejected')),
  assigned_by UUID,
  submitted_at TIMESTAMP WITH TIME ZONE,
  approved_by UUID,
  approved_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  points_awarded INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.point_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- RLS policies for point_rules
CREATE POLICY "Anyone can view active point rules" ON public.point_rules
  FOR SELECT USING (is_active = true);

CREATE POLICY "Admins can manage point rules" ON public.point_rules
  FOR ALL USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

-- RLS policies for point_transactions
CREATE POLICY "Admins can view all transactions" ON public.point_transactions
  FOR SELECT USING (is_admin(auth.uid()));

CREATE POLICY "Members can view their own transactions" ON public.point_transactions
  FOR SELECT USING (member_id = get_member_id(auth.uid()));

CREATE POLICY "System can insert transactions" ON public.point_transactions
  FOR INSERT WITH CHECK (true);

-- RLS policies for certificates
CREATE POLICY "Admins can manage all certificates" ON public.certificates
  FOR ALL USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "Members can view their own certificates" ON public.certificates
  FOR SELECT USING (member_id = get_member_id(auth.uid()));

CREATE POLICY "Members can insert their own certificates" ON public.certificates
  FOR INSERT WITH CHECK (member_id = get_member_id(auth.uid()));

-- RLS policies for checkin_logs
CREATE POLICY "Admins can view all checkin logs" ON public.checkin_logs
  FOR SELECT USING (is_admin(auth.uid()));

CREATE POLICY "Members can manage their own checkin logs" ON public.checkin_logs
  FOR ALL USING (member_id = get_member_id(auth.uid()))
  WITH CHECK (member_id = get_member_id(auth.uid()));

-- RLS policies for tasks
CREATE POLICY "Admins can manage all tasks" ON public.tasks
  FOR ALL USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "Members can view their own tasks" ON public.tasks
  FOR SELECT USING (member_id = get_member_id(auth.uid()));

CREATE POLICY "Members can update their own tasks" ON public.tasks
  FOR UPDATE USING (member_id = get_member_id(auth.uid()));

-- Insert default point rules
INSERT INTO public.point_rules (action_slug, display_name, display_name_ar, points_value, is_dynamic, category, description) VALUES
  ('checkin_attended', 'Log a check-in', 'تسجيل متابعة', 50, false, 'engagement', 'Points awarded for attending a job checkin'),
  ('certificate_approved', 'Certificate Approved', 'اعتماد شهادة', 30, false, 'learning', 'Points awarded when a certificate is approved'),
  ('challenges_track_entry', 'Challenges Track Entry Bonus', 'مكافأة الانضمام لمسار تحديات', 500, false, 'track', 'One-time bonus for joining the Challenges track'),
  ('task_completed', 'Task Task Completed', 'إنجاز مهمة المهام', 0, true, 'task', 'Dynamic points based on task hours'),
  ('daily_login', 'Daily Login', 'تسجيل الدخول اليومي', 5, false, 'engagement', 'Points for daily platform login'),
  ('profile_complete', 'Profile Completion', 'إكمال الملف الشخصي', 100, false, 'onboarding', 'Points for completing profile'),
  ('attachment_uploaded', 'Attachment Uploaded', 'رفع المرفقات', 20, false, 'onboarding', 'Points for uploading Attachment');

-- Create function to award points
CREATE OR REPLACE FUNCTION public.award_points(
  _member_id UUID,
  _action_slug TEXT,
  _reason TEXT,
  _reference_id UUID DEFAULT NULL,
  _reference_type TEXT DEFAULT NULL,
  _override_points INTEGER DEFAULT NULL,
  _metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _points INTEGER;
  _rule RECORD;
BEGIN
  -- Get the point rule
  SELECT * INTO _rule FROM point_rules WHERE action_slug = _action_slug AND is_active = true;

  IF _rule IS NULL THEN
    RAISE EXCEPTION 'Point rule not found: %', _action_slug;
  END IF;

  -- Use override points if provided (for dynamic calculations), otherwise use rule value
  _points := COALESCE(_override_points, _rule.points_value);

  -- Insert transaction record
  INSERT INTO point_transactions (member_id, action_slug, points_awarded, reason, reference_id, reference_type, metadata, created_by)
  VALUES (_member_id, _action_slug, _points, _reason, _reference_id, _reference_type, _metadata, auth.uid());

  RETURN _points;
END;
$$;

-- Create function to get member total points
CREATE OR REPLACE FUNCTION public.get_member_points(_member_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(points_awarded), 0)::INTEGER
  FROM point_transactions
  WHERE member_id = _member_id;
$$;

-- Add trigger for updated_at on point_rules
CREATE TRIGGER update_point_rules_updated_at
  BEFORE UPDATE ON public.point_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add trigger for updated_at on certificates
CREATE TRIGGER update_certificates_updated_at
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add trigger for updated_at on tasks
CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
