import { corsHeaders, createAdminClient, requireSuperAdmin } from '../_shared/auth.ts';

/**
 * Super Admin account control.
 *
 * Revoking access is a two-part operation on purpose:
 *   1. `profiles.is_active = false` -> RLS immediately hides every row, and the
 *      trigger in 0002 records who/when and blocks self-lockout of the last admin.
 *   2. Auth-level ban -> existing and new sessions for that user are rejected,
 *      so a still-signed-in client cannot keep refreshing its JWT.
 *
 * Only a deploy of this function can do step 2; the client degrades gracefully
 * to step 1 (still effective, but the token stays technically valid).
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = createAdminClient();
    const { user: adminUser } = await requireSuperAdmin(req, adminClient);

    const body = await req.json();
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const action = typeof body?.action === 'string' ? body.action : '';
    const reason = typeof body?.reason === 'string' ? body.reason.slice(0, 500) : null;

    const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    if (!UUID_RE.test(userId)) {
      return new Response(JSON.stringify({ error: 'A valid userId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!['suspend', 'reactivate', 'delete'].includes(action)) {
      return new Response(JSON.stringify({ error: 'action must be suspend, reactivate or delete' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (userId === adminUser.id) {
      return new Response(JSON.stringify({ error: 'You cannot perform this action on your own account' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: target, error: targetError } = await adminClient
      .from('profiles')
      .select('id, email, role, is_active')
      .eq('id', userId)
      .single();

    if (targetError || !target) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Friendly pre-check; the database trigger is the authoritative guard.
    if (target.role === 'super_admin' && target.is_active && (action === 'suspend' || action === 'delete')) {
      const { count } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'super_admin')
        .eq('is_active', true);

      if ((count ?? 0) <= 1) {
        return new Response(
          JSON.stringify({ error: 'Cannot remove the last active Super Admin' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    if (action === 'delete') {
      const { error } = await adminClient.auth.admin.deleteUser(userId);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } else {
      const suspend = action === 'suspend';

      const { error: profileError } = await adminClient
        .from('profiles')
        .update({
          is_active: !suspend,
          suspended_at: suspend ? new Date().toISOString() : null,
          suspended_reason: suspend ? reason : null,
        })
        .eq('id', userId);

      if (profileError) {
        return new Response(JSON.stringify({ error: profileError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { error: authError } = await adminClient.auth.admin.updateUserById(userId, {
        ban_duration: suspend ? '876000h' : 'none',
      });

      if (authError) {
        // The RLS revocation already took effect; report the partial result honestly.
        return new Response(
          JSON.stringify({
            success: true,
            partial: true,
            warning: `Profile access revoked, but the auth-level ban failed: ${authError.message}`,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    await adminClient.from('audit_logs').insert({
      actor_id: adminUser.id,
      action: `user.${action}`,
      target_table: 'profiles',
      target_id: userId,
      metadata: { email: target.email, role: target.role, reason },
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof Response) return err;
    const message = err instanceof Error ? err.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
