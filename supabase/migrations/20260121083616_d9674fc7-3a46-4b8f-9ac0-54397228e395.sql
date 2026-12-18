-- Add slug column to task_categories table
ALTER TABLE public.task_categories ADD COLUMN IF NOT EXISTS slug text;

-- Populate slug from name_en (lowercase, replace spaces with underscores)
UPDATE public.task_categories SET slug = LOWER(REPLACE(name_en, ' ', '_')) WHERE slug IS NULL;
