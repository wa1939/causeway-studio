-- =============================================
-- CAUSEWAY DATABASE SCHEMA
-- مساحة Causeway - قاعدة البيانات
-- =============================================

-- 1. ENUMS
-- =============================================

-- App roles enum
CREATE TYPE public.app_role AS ENUM ('admin', 'member');

-- Member status enum
CREATE TYPE public.member_status AS ENUM (
  'invited',
  'joined',
  'terms_accepted',
  'profile_complete',
  'active',
  'completed',
  'exempt',
  'removed'
);

-- Invitation status enum
CREATE TYPE public.invitation_status AS ENUM (
  'pending',
  'sent',
  'opened',
  'joined',
  'expired'
);

-- Track enum
CREATE TYPE public.track_type AS ENUM (
  'group_projects',   -- Group projects
  'learning_circles', -- Learning circles
  'mentoring',        -- Mentoring
  'workshops',        -- Workshops
  'challenges',       -- Challenges
  'tasks'             -- Open tasks
);

-- Cost type enum
CREATE TYPE public.cost_type AS ENUM (
  'committed',   -- ملتزمة
  'activated'    -- مفعّلة
);

-- Activity event type enum
CREATE TYPE public.activity_event_type AS ENUM (
  'login',
  'logout',
  'profile_update',
  'terms_accept',
  'track_select',
  'attachment_upload',
  'page_view'
);

-- 2. TABLES
-- =============================================

-- User roles table (separate for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Members table (main entity)
CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL UNIQUE,

  -- Basic info (from import)
  member_code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,

  -- Work info
  entity TEXT,


  -- Status tracking
  status member_status NOT NULL DEFAULT 'invited',

  -- Profile completion
  attachment_url TEXT,
  skills TEXT[],
  bio TEXT,
  linkedin_url TEXT,

  -- Engagement metrics
  last_login_at TIMESTAMPTZ,
  login_count INTEGER DEFAULT 0,
  profile_completion_percent INTEGER DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Invitations table
CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,

  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  status invitation_status NOT NULL DEFAULT 'pending',

  sent_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '30 days'),

  resend_count INTEGER DEFAULT 0,
  last_resent_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Terms acceptance table
CREATE TABLE public.terms_acceptance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  terms_version TEXT NOT NULL DEFAULT '1.0',
  ip_address INET,
  user_agent TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Track preferences table
CREATE TABLE public.track_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,

  track track_type NOT NULL,
  priority INTEGER DEFAULT 1,

  -- Track 4 eligibility check
  is_eligible BOOLEAN DEFAULT true,
  eligibility_reason TEXT,

  -- Status
  applied_at TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'selected',

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (member_id, track)
);

-- Activity events table
CREATE TABLE public.activity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  event_type activity_event_type NOT NULL,
  event_data JSONB DEFAULT '{}',

  ip_address INET,
  user_agent TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cost ledger table
CREATE TABLE public.cost_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,

  cost_type cost_type NOT NULL,
  category TEXT NOT NULL, -- e.g., 'training', 'coaching', 'assessment'
  description TEXT,
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT DEFAULT 'SAR',

  incurred_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Admin notes table (private)
CREATE TABLE public.admin_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE NOT NULL,

  note TEXT NOT NULL,
  is_private BOOLEAN DEFAULT true,

  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit log table
CREATE TABLE public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,

  old_data JSONB,
  new_data JSONB,

  ip_address INET,
  user_agent TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cost settings table
CREATE TABLE public.cost_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  setting_key TEXT NOT NULL UNIQUE,
  setting_value DECIMAL(10,2) NOT NULL,
  description TEXT,

  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. INDEXES
-- =============================================

CREATE INDEX idx_members_status ON public.members(status);
CREATE INDEX idx_members_entity ON public.members(entity);
CREATE INDEX idx_members_email ON public.members(email);
CREATE INDEX idx_members_member_code ON public.members(member_code);
CREATE INDEX idx_invitations_token ON public.invitations(token);
CREATE INDEX idx_invitations_member ON public.invitations(member_id);
CREATE INDEX idx_track_preferences_member ON public.track_preferences(member_id);
CREATE INDEX idx_activity_events_member ON public.activity_events(member_id);
CREATE INDEX idx_activity_events_created ON public.activity_events(created_at DESC);
CREATE INDEX idx_cost_ledger_member ON public.cost_ledger(member_id);
CREATE INDEX idx_audit_log_entity ON public.audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_user ON public.audit_log(user_id);
CREATE INDEX idx_audit_log_created ON public.audit_log(created_at DESC);

-- 4. FUNCTIONS
-- =============================================

-- Check if user has a specific role (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;

-- Get member ID for current user
CREATE OR REPLACE FUNCTION public.get_member_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.members WHERE user_id = _user_id LIMIT 1
$$;

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Update member profile completion percentage
CREATE OR REPLACE FUNCTION public.calculate_profile_completion(_member_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  completion INTEGER := 0;
  p RECORD;
BEGIN
  SELECT * INTO p FROM public.members WHERE id = _member_id;

  IF p IS NULL THEN RETURN 0; END IF;

  -- Basic info (30%)
  IF p.name_ar IS NOT NULL THEN completion := completion + 10; END IF;
  IF p.email IS NOT NULL THEN completion := completion + 10; END IF;
  IF p.phone IS NOT NULL THEN completion := completion + 10; END IF;

  -- Attachment (30%)
  IF p.attachment_url IS NOT NULL THEN completion := completion + 30; END IF;

  -- Skills & Experience (20%)
  IF p.skills IS NOT NULL AND array_length(p.skills, 1) > 0 THEN completion := completion + 10; END IF;
  IF p.bio IS NOT NULL THEN completion := completion + 10; END IF;

  -- Track selection (20%)
  IF EXISTS (SELECT 1 FROM public.track_preferences WHERE member_id = _member_id) THEN
    completion := completion + 20;
  END IF;

  -- Update the member
  UPDATE public.members SET profile_completion_percent = completion WHERE id = _member_id;

  RETURN completion;
END;
$$;

-- 5. TRIGGERS
-- =============================================

-- Auto-update updated_at for members
CREATE TRIGGER update_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-update updated_at for admin_notes
CREATE TRIGGER update_admin_notes_updated_at
  BEFORE UPDATE ON public.admin_notes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 6. ENABLE ROW LEVEL SECURITY
-- =============================================

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms_acceptance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_settings ENABLE ROW LEVEL SECURITY;

-- 7. RLS POLICIES
-- =============================================

-- User roles policies
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Members policies
CREATE POLICY "Members can view their own data"
  ON public.members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all members"
  ON public.members FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Members can update their own data"
  ON public.members FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can manage all members"
  ON public.members FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Invitations policies (public read for token validation)
CREATE POLICY "Anyone can view invitations by token"
  ON public.invitations FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can manage invitations"
  ON public.invitations FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Terms acceptance policies
CREATE POLICY "Members can view their own terms acceptance"
  ON public.terms_acceptance FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Members can accept terms"
  ON public.terms_acceptance FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all terms acceptances"
  ON public.terms_acceptance FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Track preferences policies
CREATE POLICY "Members can manage their track preferences"
  ON public.track_preferences FOR ALL
  TO authenticated
  USING (
    member_id = public.get_member_id(auth.uid())
    OR public.is_admin(auth.uid())
  )
  WITH CHECK (
    member_id = public.get_member_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Admins can view all track preferences"
  ON public.track_preferences FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Activity events policies
CREATE POLICY "Members can insert their own events"
  ON public.activity_events FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Members can view their own events"
  ON public.activity_events FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view all events"
  ON public.activity_events FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Cost ledger policies
CREATE POLICY "Admins can manage cost ledger"
  ON public.cost_ledger FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Admin notes policies
CREATE POLICY "Admins can manage admin notes"
  ON public.admin_notes FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Audit log policies
CREATE POLICY "Admins can view audit log"
  ON public.audit_log FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "System can insert audit log"
  ON public.audit_log FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Cost settings policies
CREATE POLICY "Anyone can view cost settings"
  ON public.cost_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage cost settings"
  ON public.cost_settings FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 8. INSERT DEFAULT COST SETTINGS
-- =============================================

INSERT INTO public.cost_settings (setting_key, setting_value, description) VALUES
  ('committed_per_member', 5000.00, 'التكلفة الملتزمة لكل مشارك'),
  ('training_cost', 2000.00, 'تكلفة التدريب'),
  ('coaching_cost', 3000.00, 'تكلفة الكوتشنق'),
  ('assessment_cost', 1500.00, 'تكلفة التقييم');
