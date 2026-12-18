-- Add 'withdrawn' to member_status enum
ALTER TYPE member_status ADD VALUE IF NOT EXISTS 'withdrawn';

COMMENT ON TYPE member_status IS 'Member lifecycle status including withdrawn for voluntary exits';
