import type { SupabaseClient } from '@supabase/supabase-js';

export type NotificationType =
  | 'clip_generated'
  | 'clip_published'
  | 'publish_failed'
  | 'process_failed'
  | 'viral_alert'
  | 'quota_warning'
  | 'system_alert';

export async function dispatchNotification(
  supabase: SupabaseClient,
  params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
    fcmServerKey?: string;
  }
): Promise<void> {
  await supabase.from('notifications').insert({
    user_id: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    metadata: params.metadata ?? null,
    is_read: false,
  });

  if (!params.fcmServerKey) return;

  const { data: settings } = await supabase
    .from('user_settings')
    .select('push_enabled')
    .eq('user_id', params.userId)
    .single();

  if (settings && settings.push_enabled === false) return;

  const { data: tokens } = await supabase
    .from('device_tokens')
    .select('fcm_token')
    .eq('user_id', params.userId)
    .eq('platform', 'android');

  if (!tokens || tokens.length === 0) return;

  for (const row of tokens) {
    try {
      await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          Authorization: `key=${params.fcmServerKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: row.fcm_token,
          notification: {
            title: params.title,
            body: params.message,
          },
          data: {
            type: params.type,
            ...(params.metadata ?? {}),
          },
        }),
      });
    } catch {
      // Do not crash worker on push delivery failure
    }
  }
}
