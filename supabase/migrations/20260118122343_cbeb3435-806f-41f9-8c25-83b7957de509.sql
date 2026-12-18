-- Add period tracking to point_transactions
ALTER TABLE public.point_transactions
ADD COLUMN IF NOT EXISTS period_month DATE DEFAULT date_trunc('month', now())::date;

-- Create archive table for reset history
CREATE TABLE public.points_reset_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reset_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reset_by UUID NOT NULL,
  period_month DATE NOT NULL,
  total_transactions_archived INTEGER NOT NULL DEFAULT 0,
  total_points_archived INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

-- Enable RLS
ALTER TABLE public.points_reset_log ENABLE ROW LEVEL SECURITY;

-- Only admins can manage reset log
CREATE POLICY "Admins can manage reset log" ON public.points_reset_log
  FOR ALL USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));
