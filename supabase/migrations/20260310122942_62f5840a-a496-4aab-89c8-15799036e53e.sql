-- Drop the restrictive policy that only allows viewing assigned members' Attachments
DROP POLICY IF EXISTS "Account task_leads can view assigned Attachments" ON storage.objects;

-- Create a new policy allowing account task_leads to view all Attachments (matches members table SELECT policy)
CREATE POLICY "Account task_leads can view all Attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'attachments' AND is_coordinator(auth.uid())
);
