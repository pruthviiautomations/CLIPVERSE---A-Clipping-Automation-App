import type { SupabaseClient } from '@supabase/supabase-js';
import { getPublisherAdapter, type SupportedPublishPlatform } from '../publishers/index.js';
import { decryptVaultSecret } from './vault.js';

/** Fetches the newest available metrics and lets migration 0005 recalculate scores. */
export async function syncPublishedAnalytics(
  supabase: SupabaseClient,
  encryptionKey: string
): Promise<number> {
  const { data: jobs } = await supabase
    .from('publishing_jobs')
    .select('clip_id, owner_id, platform, platform_post_id, social_accounts(*)')
    .eq('status', 'published')
    .not('platform_post_id', 'is', null)
    .limit(100);

  let synced = 0;
  for (const job of jobs || []) {
    const account = job.social_accounts as unknown as {
      id: string;
      account_id: string;
      access_token_encrypted: string;
    } | null;
    if (!account || !job.platform_post_id) continue;

    const publisher = getPublisherAdapter(job.platform as SupportedPublishPlatform);
    if (!publisher.fetchAnalytics) continue;

    try {
      const accessToken = encryptionKey
        ? decryptVaultSecret(account.access_token_encrypted, encryptionKey)
        : account.access_token_encrypted;
      const metrics = await publisher.fetchAnalytics({
        platformPostId: job.platform_post_id as string,
        accountId: account.account_id,
        accessToken,
      });
      if (!metrics.supported) continue;

      const { error } = await supabase.from('clip_analytics').insert({
        clip_id: job.clip_id,
        owner_id: job.owner_id,
        platform: job.platform,
        views: metrics.views,
        likes: metrics.likes,
        comments: metrics.comments,
        shares: metrics.shares,
        watch_time_seconds: metrics.watchTimeSeconds,
      });
      if (!error) synced += 1;
    } catch {
      // A provider can temporarily deny analytics without stopping publishing.
    }
  }
  return synced;
}
