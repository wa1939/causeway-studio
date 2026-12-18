-- Update attachments bucket to allow image files for checkin proofs
UPDATE storage.buckets
SET
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'message/rfc822'
  ],
  file_size_limit = 10485760  -- 10MB to match the UI validation
WHERE id = 'attachments';
