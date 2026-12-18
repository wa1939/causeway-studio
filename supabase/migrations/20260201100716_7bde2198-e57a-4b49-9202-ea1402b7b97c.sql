-- Add DELETE policy so members can replace/delete their own Attachments
CREATE POLICY "Members can delete their own Attachment"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'attachments'
  AND (storage.foldername(name))[1] = (
    SELECT id::text
    FROM public.members
    WHERE user_id = auth.uid()
  )
);

-- Also add DELETE policy for admins
CREATE POLICY "Admins can delete all Attachments"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'attachments'
  AND public.is_admin(auth.uid())
);
