-- Create storage bucket for Attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'attachments',
  'attachments',
  true,
  5242880, -- 5MB limit
  ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
) ON CONFLICT (id) DO NOTHING;

-- RLS policies for Attachments bucket
CREATE POLICY "Members can upload their own Attachment"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'attachments'
  AND (storage.foldername(name))[1] = (
    SELECT id::text FROM public.members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Members can update their own Attachment"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'attachments'
  AND (storage.foldername(name))[1] = (
    SELECT id::text FROM public.members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Attachments are publicly readable"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'attachments');

CREATE POLICY "Admins can manage all Attachments"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'attachments'
  AND public.is_admin(auth.uid())
)
WITH CHECK (
  bucket_id = 'attachments'
  AND public.is_admin(auth.uid())
);
