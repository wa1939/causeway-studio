import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import JSZip from "https://esm.sh/jszip@3.10.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const RequestSchema = z.object({
  memberIds: z.array(z.string().uuid()).max(500).optional(),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify user is admin or account task_lead
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin or account task_lead
    const { data: roles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isAdmin = roles?.some(r => r.role === 'admin');
    const isCoordinator = roles?.some(r => r.role === 'coordinator');

    if (!isAdmin && !isCoordinator) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Admin or Account TaskLead access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate request body
    let memberIds: string[] | null = null;
    if (req.method === 'POST') {
      try {
        const body = await req.json();
        const parsed = RequestSchema.safeParse(body);
        if (parsed.success && parsed.data.memberIds && parsed.data.memberIds.length > 0) {
          memberIds = parsed.data.memberIds;
          console.log(`Filtering Attachments for ${memberIds.length} specific members`);
        }
      } catch {
        // No body or invalid JSON, proceed without filter
      }
    }

    console.log(`User ${user.email} (admin: ${isAdmin}, coordinator: ${isCoordinator}) requesting Attachment download`);

    // Get members with Attachments
    let membersQuery = supabaseAdmin
      .from('members')
      .select('id, name_ar, name_en, member_code, attachment_url')
      .not('attachment_url', 'is', null);

    if (memberIds && memberIds.length > 0) {
      membersQuery = membersQuery.in('id', memberIds);
    } else if (isCoordinator && !isAdmin) {
      membersQuery = membersQuery.contains('coordinator_ids', [user.id]);
    }

    const { data: members, error: membersError } = await membersQuery;

    if (membersError) {
      console.error('Error fetching members:', membersError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch members' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!members || members.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No Attachments found to download' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${members.length} members with Attachments`);

    const zip = new JSZip();
    let successCount = 0;
    let errorCount = 0;

    for (const member of members) {
      try {
        let path = member.attachment_url;
        if (path.includes('/storage/v1/object/')) {
          path = path.split('/attachments/').pop() || path;
        }

        const { data: fileData, error: downloadError } = await supabaseAdmin.storage
          .from('attachments')
          .download(path);

        if (downloadError) {
          console.error(`Error downloading Attachment for ${member.name_ar}:`, downloadError);
          errorCount++;
          continue;
        }

        const ext = path.split('.').pop() || 'pdf';
        const safeName = (member.name_ar || member.name_en || member.member_code)
          .replace(/[^\u0600-\u06FF\w\s-]/g, '')
          .trim();
        const fileName = `${safeName}_${member.member_code}.${ext}`;

        const arrayBuffer = await fileData.arrayBuffer();
        zip.file(fileName, arrayBuffer);
        successCount++;
      } catch (err) {
        console.error(`Error processing Attachment for member ${member.id}:`, err);
        errorCount++;
      }
    }

    if (successCount === 0) {
      return new Response(
        JSON.stringify({ error: 'No Attachments could be downloaded' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`ZIP created with ${successCount} files (${errorCount} errors)`);

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const date = new Date().toISOString().split('T')[0];
    const filename = `cvs_${date}.zip`;

    return new Response(zipBlob, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });

  } catch (error: unknown) {
    console.error('Unexpected error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
