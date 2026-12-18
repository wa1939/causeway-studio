-- Add completion_note column to members table
ALTER TABLE members
ADD COLUMN IF NOT EXISTS completion_note text;

COMMENT ON COLUMN members.completion_note IS
'ملاحظة المنسّق عند تسجيل إكمال البرنامج';
