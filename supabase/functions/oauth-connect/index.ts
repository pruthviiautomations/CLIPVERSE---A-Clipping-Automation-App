import { corsHeaders, createAdminClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { decryptSecret } from '../_shared/crypto.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const adminClient = createAdminClient();
    const { user } = await requireAuthenticatedUser(req, adminClient);
    const encryptionKey = Deno.env.get('ENCRYPTION_KEY') ?? '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';

    const body = await req.json();
    const platform = body?.platform as string;

    const redirectUri = `${supabaseUrl}/functions/v1/oauth-callback`;
    const state = btoa(JSON.stringify({ userId: user.id, platform, ts: Date.now() }));

    async function getVaultKey(keyName: string): Promise<string | null> {
      const { data } = await adminClient
        .from('service_credentials')
        .select('encrypted_value')
        .eq('key_name', keyName)
        .single();
      if (!data?.encrypted_value || !encryptionKey) return null;
      return decryptSecret(data.encrypted_value, encryptionKey);
    }

    if (platform === 'youtube_shorts') {
      const clientId = await getVaultKey('youtube_client_id');
      if (!clientId) {
        return new Response(
          JSON.stringify({ error: 'YouTube OAuth Client ID is missing. Add it in Connections first.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
        access_type: 'offline',
        prompt: 'consent',
        state,
      });
      return new Response(
        JSON.stringify({ authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (platform === 'tiktok') {
      const clientKey = await getVaultKey('tiktok_client_key');
      if (!clientKey) {
        return new Response(
          JSON.stringify({ error: 'TikTok Client Key is missing. Add it in Connections first.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const params = new URLSearchParams({
        client_key: clientKey,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'user.info.basic,video.upload,video.publish',
        state,
      });
      return new Response(
        JSON.stringify({ authUrl: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (platform === 'instagram_reels' || platform === 'facebook_reels') {
      const metaAppId = await getVaultKey('meta_app_credentials');
      if (!metaAppId) {
        return new Response(
          JSON.stringify({ error: 'Meta App ID is missing. Add it in Connections first.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const scope =
        platform === 'instagram_reels'
          ? 'instagram_basic,instagram_content_publish,pages_show_list'
          : 'pages_show_list,pages_manage_posts,publish_video';
      const params = new URLSearchParams({
        client_id: metaAppId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope,
        state,
      });
      return new Response(
        JSON.stringify({ authUrl: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: `Unsupported platform: ${platform}` }), {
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
