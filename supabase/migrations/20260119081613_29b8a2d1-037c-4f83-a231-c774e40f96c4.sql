-- 1. Add profile_completed_at column to members
ALTER TABLE public.members
ADD COLUMN IF NOT EXISTS profile_completed_at timestamp with time zone;

-- 2. Make the attachments bucket private instead of public
UPDATE storage.buckets SET public = false WHERE id = 'attachments';

-- 3. Drop the existing public read policy and replace with proper RLS
DROP POLICY IF EXISTS "Public read access to Attachments" ON storage.objects;

-- 4. Create proper policies for Attachment access (only member and admins)
CREATE POLICY "Members can view their own Attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'attachments'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Admins can view all Attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'attachments'
  AND public.is_admin(auth.uid())
);

CREATE POLICY "TaskLeads can view all Attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'attachments'
  AND public.is_task_lead(auth.uid())
);
