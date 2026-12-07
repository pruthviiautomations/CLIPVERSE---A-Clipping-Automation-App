import type { SupabaseClient } from '@supabase/supabase-js';

const BUCKET = 'clipverse-media';
const PAGE_SIZE = 50;

/**
 * Extracts the object path from either a stored path or a signed URL.
 * The worker used to persist signed URLs in `clips.storage_url`, so older rows
 * have to be parsed: https://<ref>.supabase.co/storage/v1/object/sign/
 * clipverse-media/<owner>/clips/<file>.mp4?token=...
 */
export function extractStoragePath(urlOrPath: string | null | undefined): string | null {
  if (!urlOrPath) return null;

  if (!/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath.replace(/^\/+/, '');
  }

  const marker = `/${BUCKET}/`;
  const index = urlOrPath.indexOf(marker);
  if (index === -1) return null;

  const tail = urlOrPath.slice(index + marker.length);
  const path = tail.split('?')[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

async function settingDays(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase
    .from('platform_settings')
    .select('value')
    .eq('key', 'clip_retention_days')
    .maybeSingle();

  const raw = data?.value;
  const days = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(days) ? days : 7;
}

/**
 * Free-plan retention.
 *
 * Supabase Free allows 1 GB of file storage and does not bill the overage — it
 * restricts the project. Deleting expired media keeps a long-lived deployment
 * inside that allowance. Only the media object is removed: the clip row and its
 * publishing history stay, so analytics and platform counts remain correct.
 *
 * `clip_retention_days = 0` disables the sweep and keeps media forever.
 */
export async function runRetentionSweep(supabase: SupabaseClient): Promise<void> {
  const retentionDays = await settingDays(supabase);
  if (retentionDays <= 0) return;

  const cutoff = new Date(Date.now() - retentionDays * 86_400_000).toISOString();

  const { data: clips, error } = await supabase
    .from('clips')
    .select('id, owner_id, storage_path, thumbnail_storage_path, storage_url, thumbnail_url')
    .lt('created_at', cutoff)
    .is('media_purged_at', null)
    .limit(PAGE_SIZE);

  if (error) {
    console.error('[CLIPVERSE Worker] Retention query failed:', error.message);
    return;
  }
  if (!clips || clips.length === 0) return;

  let purged = 0;

  for (const clip of clips) {
    // Never pull media out from under an in-flight publish.
    const { data: pending } = await supabase
      .from('publishing_jobs')
      .select('id')
      .eq('clip_id', clip.id)
      .in('status', ['scheduled', 'publishing'])
      .limit(1);

    if (pending && pending.length > 0) continue;

    const paths = [
      clip.storage_path || extractStoragePath(clip.storage_url),
      clip.thumbnail_storage_path || extractStoragePath(clip.thumbnail_url),
    ].filter((path): path is string => Boolean(path));

    if (paths.length > 0) {
      await supabase.storage.from(BUCKET).remove(paths);
    }

    const { error: updateError } = await supabase
      .from('clips')
      .update({
        media_purged_at: new Date().toISOString(),
        storage_url: '',
        thumbnail_url: null,
      })
      .eq('id', clip.id);

    if (!updateError) purged += 1;
  }

  if (purged > 0) {
    console.log(
      `[CLIPVERSE Worker] Retention: purged media for ${purged} clip(s) older than ${retentionDays} day(s).`
    );
  }
}

/**
 * Light database housekeeping for the 500 MB quota. Runs the SQL function that
 * trims old notifications and audit entries; clip/job history is untouched.
 */
export async function runDbHousekeeping(supabase: SupabaseClient): Promise<void> {
  const { error } = await supabase.rpc('housekeeping');
  if (error && !error.message.includes('function')) {
    console.error('[CLIPVERSE Worker] Housekeeping failed:', error.message);
  }
}
