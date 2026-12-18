-- Additional member fields from the import sheet
ALTER TABLE public.members
ADD COLUMN IF NOT EXISTS category text;
