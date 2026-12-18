-- Optional member profile fields
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS location text;
COMMENT ON COLUMN public.members.location IS 'City or region (optional)';
