import { corsHeaders, createAdminClient, requireAuthenticatedUser, requireSuperAdmin } from '../_shared/auth.ts';
import { encryptSecret, decryptSecret, maskSecret } from '../_shared/crypto.ts';

const ALLOWED_KEYS = new Set([
  'worker_webhook_url',
  'openai_api_key',
  'anthropic_api_key',
  'deepgram_api_key',
  'openshorts_api_key',
  'clipsdk_api_key',
  'youtube_client_id',
  'youtube_client_secret',
  'tiktok_client_key',
  'meta_app_credentials',
]);

async function testExternalCredential(keyName: string, secretValue: string): Promise<{ ok: boolean; error?: string }> {
  if (keyName === 'openai_api_key') {
    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${secretValue}` },
    });
    if (!res.ok) return { ok: false, error: `OpenAI rejected key (HTTP ${res.status})` };
    return { ok: true };
  }

  if (keyName === 'deepgram_api_key') {
    const res = await fetch('https://api.deepgram.com/v1/projects', {
      headers: { Authorization: `Token ${secretValue}` },
    });
    if (!res.ok) return { ok: false, error: `Deepgram rejected key (HTTP ${res.status})` };
    return { ok: true };
  }

  if (keyName === 'anthropic_api_key') {
    const res = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': secretValue,
        'anthropic-version': '2023-06-01',
      },
    });
    if (!res.ok) return { ok: false, error: `Anthropic rejected key (HTTP ${res.status})` };
    return { ok: true };
  }

  if (keyName === 'worker_webhook_url') {
    const cleanUrl = secretValue.replace(/\/+$/, '');
    const res = await fetch(`${cleanUrl}/health`);
    if (!res.ok) return { ok: false, error: `Worker health endpoint returned HTTP ${res.status}` };
    return { ok: true };
  }

  if (keyName === 'youtube_client_id') {
    if (!secretValue.endsWith('.apps.googleusercontent.com')) {
      return { ok: false, error: 'YouTube Client ID must end with .apps.googleusercontent.com' };
    }
    return { ok: true };
  }

  if (keyName === 'openshorts_api_key' || keyName === 'clipsdk_api_key') {
    return {
      ok: false,
      error: 'Credential saved, but automated API verification is unavailable until external provider API docs are confirmed.',
    };
  }

  // OAuth client secrets cannot be tested standalone without full OAuth consent flow
  if (secretValue.length < 8) {
    return { ok: false, error: 'Credential appears too short.' };
  }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = createAdminClient();
    const encryptionKey = Deno.env.get('ENCRYPTION_KEY') ?? '';
    const body = await req.json();
    const action = body?.action;

    if (action === 'list') {
      await requireAuthenticatedUser(req, adminClient);
      const { data, error } = await adminClient
        .from('service_credentials')
        .select('key_name, masked_preview, is_connected, last_tested_at, last_error');
      if (error) throw new Error(error.message);
      return new Response(JSON.stringify({ credentials: data ?? [] }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { user: adminUser } = await requireSuperAdmin(req, adminClient);

    if (!encryptionKey || encryptionKey.length < 16) {
      return new Response(
        JSON.stringify({ error: 'Server ENCRYPTION_KEY secret is not configured in Supabase Edge Function secrets.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const keyName = typeof body?.keyName === 'string' ? body.keyName.trim() : '';
    if (!ALLOWED_KEYS.has(keyName)) {
      return new Response(JSON.stringify({ error: `Unsupported credential key: ${keyName}` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'upsert') {
      const value = typeof body?.value === 'string' ? body.value.trim() : '';
      if (!value) {
        return new Response(JSON.stringify({ error: 'Credential value is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const encrypted = await encryptSecret(value, encryptionKey);
      const masked = maskSecret(value);

      const { error } = await adminClient.from('service_credentials').upsert({
        key_name: keyName,
        updated_by: adminUser.id,
        encrypted_value: encrypted,
        masked_preview: masked,
        is_connected: true,
        last_error: null,
        updated_at: new Date().toISOString(),
      });

      if (error) throw new Error(error.message);

      await adminClient.from('audit_logs').insert({
        actor_id: adminUser.id,
        action: 'credential.updated',
        target_table: 'service_credentials',
        target_id: keyName,
      });

      return new Response(JSON.stringify({ success: true, masked_preview: masked }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'test') {
      const { data: row, error } = await adminClient
        .from('service_credentials')
        .select('encrypted_value')
        .eq('key_name', keyName)
        .single();

      if (error || !row) {
        return new Response(JSON.stringify({ ok: false, error: 'Credential not saved yet. Save it first.' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const plaintext = await decryptSecret(row.encrypted_value, encryptionKey);
      const testResult = await testExternalCredential(keyName, plaintext);

      await adminClient
        .from('service_credentials')
        .update({
          is_connected: testResult.ok,
          last_tested_at: new Date().toISOString(),
          last_error: testResult.error ?? null,
        })
        .eq('key_name', keyName);

      return new Response(JSON.stringify(testResult), {
        status: testResult.ok ? 200 : 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      await adminClient.from('service_credentials').delete().eq('key_name', keyName);
      await adminClient.from('audit_logs').insert({
        actor_id: adminUser.id,
        action: 'credential.deleted',
        target_table: 'service_credentials',
        target_id: keyName,
      });
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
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
