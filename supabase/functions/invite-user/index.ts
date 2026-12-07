import { corsHeaders, createAdminClient, requireSuperAdmin } from '../_shared/auth.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = createAdminClient();
    const { user: adminUser } = await requireSuperAdmin(req, adminClient);

    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const role = body?.role === 'super_admin' ? 'super_admin' : 'creator';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Valid email address is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: {
        role,
        invited_by: adminUser.id,
      },
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // The signup trigger always provisions 'creator'. Privileged roles are only
    // ever applied here, with the service role, after the profile exists.
    if (data.user && role !== 'creator') {
      const { error: roleError } = await adminClient
        .from('profiles')
        .update({ role })
        .eq('id', data.user.id);

      if (roleError) {
        return new Response(JSON.stringify({ error: roleError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    await adminClient.from('audit_logs').insert({
      actor_id: adminUser.id,
      action: 'user.invited',
      target_table: 'profiles',
      target_id: data.user?.id ?? null,
      metadata: { email, role },
    });

    return new Response(JSON.stringify({ success: true, userId: data.user?.id }), {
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
