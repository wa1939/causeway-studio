-- Create task_lead invitations table
CREATE TABLE public.task_lead_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text,
  token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex'::text),
  status text NOT NULL DEFAULT 'pending',
  expires_at timestamp with time zone DEFAULT (now() + interval '7 days'),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  joined_at timestamp with time zone,
  UNIQUE(email),
  UNIQUE(token)
);

-- Enable RLS
ALTER TABLE public.task_lead_invitations ENABLE ROW LEVEL SECURITY;

-- RLS policies for task_lead_invitations
CREATE POLICY "Admins can manage task_lead invitations"
  ON public.task_lead_invitations
  FOR ALL
  USING (is_admin(auth.uid()))
  WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "Anyone can view invitation by token"
  ON public.task_lead_invitations
  FOR SELECT
  USING (true);
