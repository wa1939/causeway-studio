import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://esm.sh/zod@3.23.8';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const AssignRoleSchema = z.object({
  userId: z.string().uuid('Invalid userId format'),
  invitationId: z.string().uuid('Invalid invitationId format'),
  role: z.enum(['task_lead', 'coordinator'], { errorMap: () => ({ message: 'Role must be task_lead or coordinator' }) }),
});

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // SECURITY: Verify the caller's identity via JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('Missing or invalid Authorization header');
      return new Response(
        JSON.stringify({ error: 'Unauthorized - missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create user client to verify JWT
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);

    if (claimsError || !claimsData?.claims) {
      console.error('JWT verification failed:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authenticatedUserId = claimsData.claims.sub;
    const authenticatedUserEmail = claimsData.claims.email;

    console.log(`Authenticated user: ${authenticatedUserId}`);

    // Validate input
    const rawBody = await req.json();
    const parsed = AssignRoleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const { userId, invitationId, role } = parsed.data;

    // SECURITY: Verify the userId matches the authenticated user
    if (userId !== authenticatedUserId) {
      console.error(`User ID mismatch: request userId=${userId}, authenticated=${authenticatedUserId}`);
      return new Response(
        JSON.stringify({ error: 'Forbidden - user ID does not match authenticated user' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create service role client to bypass RLS for admin operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the invitation exists and check its status
    const { data: invitation, error: inviteError } = await supabaseAdmin
      .from('task_lead_invitations')
      .select('*')
      .eq('id', invitationId)
      .single();

    if (inviteError || !invitation) {
      console.error('Invitation lookup error:', inviteError);
      return new Response(
        JSON.stringify({ error: 'Invalid invitation' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // SECURITY: Verify the invitation is not already used
    if (invitation.status === 'joined') {
      console.error(`Invitation already used: ${invitationId}`);
      return new Response(
        JSON.stringify({ error: 'This invitation has already been used' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // SECURITY: Verify the invitation email matches the authenticated user's email
    if (invitation.email.toLowerCase() !== authenticatedUserEmail?.toLowerCase()) {
      console.error(`Email mismatch`);
      return new Response(
        JSON.stringify({ error: 'Forbidden - invitation email does not match your account' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // SECURITY: Verify the role matches the intended role from the invitation
    if (invitation.intended_role !== role) {
      console.error(`Role mismatch`);
      return new Response(
        JSON.stringify({ error: 'Forbidden - role does not match invitation' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if invitation is expired
    if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
      console.error(`Invitation expired: ${invitationId}`);
      return new Response(
        JSON.stringify({ error: 'This invitation has expired' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Insert the role using service role (bypasses RLS)
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: userId,
        role: role,
      });

    if (roleError) {
      if (roleError.code === '23505') {
        console.log('Role already exists for user');
      } else {
        console.error('Error inserting role:', roleError);
        return new Response(
          JSON.stringify({ error: 'Failed to assign role' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Update invitation status
    const { error: updateError } = await supabaseAdmin
      .from('task_lead_invitations')
      .update({
        status: 'joined',
        joined_at: new Date().toISOString(),
      })
      .eq('id', invitationId);

    if (updateError) {
      console.error('Error updating invitation:', updateError);
    }

    console.log(`Successfully assigned role '${role}' to user ${userId}`);

    return new Response(
      JSON.stringify({ success: true, role }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
