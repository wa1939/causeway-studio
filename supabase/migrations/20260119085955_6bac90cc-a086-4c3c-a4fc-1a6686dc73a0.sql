-- Table to store AI-generated development plans
CREATE TABLE public.development_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  learning_goal TEXT,
  plan_content TEXT NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  version INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table to store mock checkin bookings/tracking
CREATE TABLE public.sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  booking_link_clicked_at TIMESTAMP WITH TIME ZONE,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  host_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table to store external learning link configuration
CREATE TABLE public.app_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_by UUID
);

-- Insert default settings
INSERT INTO public.app_settings (setting_key, setting_value, description)
VALUES
  ('learning_external_url', 'https://www.linkedin.com/learning', 'External URL for learning platform redirect'),
  ('session_booking_url', '', 'Microsoft Booking embed URL for mock checkins');

-- Enable RLS
ALTER TABLE public.development_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Development plans policies
CREATE POLICY "Members can view their own plans" ON public.development_plans
  FOR SELECT USING (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
  );

CREATE POLICY "Members can insert their own plans" ON public.development_plans
  FOR INSERT WITH CHECK (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
  );

CREATE POLICY "Admins can view all plans" ON public.development_plans
  FOR SELECT USING (public.is_admin(auth.uid()));

-- Mock checkins policies
CREATE POLICY "Members can view their own checkins" ON public.sessions
  FOR SELECT USING (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
  );

CREATE POLICY "Members can insert their own checkins" ON public.sessions
  FOR INSERT WITH CHECK (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
  );

CREATE POLICY "Members can update their own checkins" ON public.sessions
  FOR UPDATE USING (
    member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
  );

CREATE POLICY "Admins can manage all checkins" ON public.sessions
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "TaskLeads can view all checkins" ON public.sessions
  FOR SELECT USING (public.is_task_lead(auth.uid()));

-- App settings policies
CREATE POLICY "Everyone can read settings" ON public.app_settings
  FOR SELECT USING (true);

CREATE POLICY "Only admins can update settings" ON public.app_settings
  FOR UPDATE USING (public.is_admin(auth.uid()));

-- Add activity event types for tracking
ALTER TYPE public.activity_event_type ADD VALUE IF NOT EXISTS 'learning_click';
ALTER TYPE public.activity_event_type ADD VALUE IF NOT EXISTS 'session_click';
ALTER TYPE public.activity_event_type ADD VALUE IF NOT EXISTS 'development_plan_generate';
