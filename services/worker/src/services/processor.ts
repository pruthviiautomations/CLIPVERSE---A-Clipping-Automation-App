import { execFile } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { SupabaseClient } from '@supabase/supabase-js';
import { selectActiveEngine, type EngineDbConfig } from '../engines/registry.js';
import { getPublisherAdapter, type SupportedPublishPlatform } from '../publishers/index.js';
import { dispatchNotification } from './notifications.js';
import { decryptVaultSecret, getDecryptedCredential } from './vault.js';

const execFileAsync = promisify(execFile);

const MAX_JOB_RETRIES = 3;
const STALE_LOCK_MINUTES = 15;

async function recordPublishAnalyticsSnapshot(
  supabase: SupabaseClient,
  clipId: string,
  ownerId: string,
  platform: string
): Promise<void> {
  // Baseline snapshot; later platform metrics recalculate the score via the
  // database trigger introduced in migration 0005.
  await supabase.from('clip_analytics').insert({
    clip_id: clipId,
    owner_id: ownerId,
    platform,
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    watch_time_seconds: 0,
  });
}

export async function recoverStaleLockedJobs(supabase: SupabaseClient): Promise<void> {
  const cutoff = new Date(Date.now() - STALE_LOCK_MINUTES * 60 * 1000).toISOString();
  await supabase
    .from('processing_jobs')
    .update({ status: 'pending', locked_by: null, locked_at: null })
    .eq('status', 'processing')
    .lt('locked_at', cutoff);
}

async function downloadVideoToWorkdir(sourceUrl: string, outPath: string): Promise<void> {
  if (/^https?:\/\//i.test(sourceUrl)) {
    // yt-dlp supports public video URLs from many platforms. It must not be
    // used to bypass DRM, authentication, or platform access controls.
    try {
      await execFileAsync('yt-dlp', [
        '--no-playlist',
        '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
        '--merge-output-format', 'mp4',
        '-o', outPath,
        sourceUrl,
      ]);
      return;
    } catch {
      // A direct file URL may not be recognized by yt-dlp; validate it before
      // accepting the fallback instead of saving an HTML page as a video.
    }
  }

  const res = await fetch(sourceUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch source video (HTTP ${res.status})`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('video/')) {
    throw new Error('Source URL did not return a video. Use a public video URL or direct upload.');
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const { writeFile } = await import('node:fs/promises');
  await writeFile(outPath, buf);
}

export async function processNextPendingJob(
  supabase: SupabaseClient,
  workerId: string,
  encryptionKey: string,
  fcmServerKey?: string
): Promise<boolean> {
  const { data: candidates } = await supabase
    .from('processing_jobs')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(1);

  const job = candidates?.[0];
  if (!job) return false;

  // Optimistic atomic lock
  const { data: lockedRows } = await supabase
    .from('processing_jobs')
    .update({
      status: 'processing',
      locked_by: workerId,
      locked_at: new Date().toISOString(),
      started_at: job.started_at || new Date().toISOString(),
      progress: 5,
    })
    .eq('id', job.id)
    .eq('status', 'pending')
    .select();

  if (!lockedRows || lockedRows.length === 0) return false;

  const workDir = join(tmpdir(), `clipverse_job_${job.id}`);
  await mkdir(workDir, { recursive: true });

  try {
    const { data: engineRows } = await supabase.from('clipping_engines').select('*');
    const adapter = await selectActiveEngine(
      (job.engine as string) || 'auto',
      (engineRows || []) as EngineDbConfig[]
    );

    const openaiApiKey =
      (await getDecryptedCredential(supabase, 'openai_api_key', encryptionKey)) ||
      process.env.OPENAI_API_KEY;

    const localSourcePath = join(workDir, 'source.mp4');
    await downloadVideoToWorkdir(job.source_video_url as string, localSourcePath);
    await supabase.from('processing_jobs').update({ progress: 30, engine: adapter.id }).eq('id', job.id);

    const artifacts = await adapter.generateClips({
      jobId: job.id as string,
      localVideoPath: localSourcePath,
      workDir,
      targetAspectRatio: '9:16',
      minDurationSec: 20,
      maxDurationSec: 75,
      applyCaptions: true,
      openaiApiKey,
      contentMode: (job.content_mode as 'general' | 'gaming') || 'general',
      gameTitle: (job.game_title as string | null) || undefined,
    });

    await supabase.from('processing_jobs').update({ progress: 80 }).eq('id', job.id);

    let savedClips = 0;
    const { data: userSettings } = await supabase
      .from('user_settings')
      .select('auto_publish, quality_threshold')
      .eq('user_id', job.owner_id)
      .single();

    for (const artifact of artifacts) {
      // Duplicate detection via SHA-256 content_hash
      const { data: dup } = await supabase
        .from('clips')
        .select('id')
        .eq('owner_id', job.owner_id)
        .eq('content_hash', artifact.contentHash)
        .limit(1);

      if (dup && dup.length > 0) continue;

      const clipStoragePath = `${job.owner_id}/clips/${job.id}_${artifact.highlight.id}.mp4`;
      const thumbStoragePath = `${job.owner_id}/thumbs/${job.id}_${artifact.highlight.id}.jpg`;

      const [clipBytes, thumbBytes] = await Promise.all([
        readFile(artifact.localFilePath),
        readFile(artifact.localThumbnailPath),
      ]);

      await supabase.storage
        .from('clipverse-media')
        .upload(clipStoragePath, clipBytes, { contentType: 'video/mp4', upsert: true });

      await supabase.storage
        .from('clipverse-media')
        .upload(thumbStoragePath, thumbBytes, { contentType: 'image/jpeg', upsert: true });

      const { data: clipSigned } = await supabase.storage
        .from('clipverse-media')
        .createSignedUrl(clipStoragePath, 60 * 60 * 24 * 7);

      const { data: thumbSigned } = await supabase.storage
        .from('clipverse-media')
        .createSignedUrl(thumbStoragePath, 60 * 60 * 24 * 7);

      const { data: insertedClip } = await supabase
        .from('clips')
        .insert({
          job_id: job.id,
          owner_id: job.owner_id,
          title: artifact.highlight.headline,
          description: artifact.highlight.summary,
          storage_url: clipSigned?.signedUrl || clipStoragePath,
          thumbnail_url: thumbSigned?.signedUrl || thumbStoragePath,
          // Persisted explicitly so the free-plan retention sweep can delete the
          // objects later instead of guessing at a signed URL.
          storage_path: clipStoragePath,
          thumbnail_storage_path: thumbStoragePath,
          duration_seconds: artifact.durationSeconds,
          hook_score: artifact.highlight.hookScore,
          virality_score: artifact.highlight.viralityScore,
          has_captions: true,
          aspect_ratio: '9:16',
          resolution: '1080x1920',
          file_size_bytes: artifact.fileSizeBytes,
          content_hash: artifact.contentHash,
          status: 'ready',
        })
        .select()
        .single();

      if (insertedClip) {
        savedClips += 1;

        if (
          userSettings?.auto_publish &&
          artifact.highlight.hookScore >= Number(userSettings.quality_threshold ?? 7.0)
        ) {
          const { data: accounts } = await supabase
            .from('social_accounts')
            .select('id, platform')
            .eq('owner_id', job.owner_id)
            .eq('is_active', true);

          for (const acc of accounts || []) {
            await supabase.from('publishing_jobs').insert({
              clip_id: insertedClip.id,
              owner_id: job.owner_id,
              platform: acc.platform,
              social_account_id: acc.id,
              status: 'scheduled',
              scheduled_at: new Date().toISOString(),
              caption: artifact.highlight.summary || artifact.highlight.headline,
              hashtags: artifact.highlight.suggestedHashtags,
              idempotency_key: `autopub:${insertedClip.id}:${acc.id}`,
            });
          }
        }
      }
    }

    await supabase
      .from('processing_jobs')
      .update({
        status: 'completed',
        progress: 100,
        clips_generated: savedClips,
        completed_at: new Date().toISOString(),
        locked_by: null,
        locked_at: null,
      })
      .eq('id', job.id);

    await dispatchNotification(supabase, {
      userId: job.owner_id as string,
      type: 'clip_generated',
      title: 'Clips Ready',
      message: `Generated ${savedClips} new clip(s) from "${job.source_title || 'Video'}".`,
      metadata: { jobId: job.id, clipsGenerated: savedClips },
      fcmServerKey,
    });

    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown processing failure';
    const nextRetry = Number(job.retry_count || 0) + 1;
    const finalFail = nextRetry >= MAX_JOB_RETRIES;

    await supabase
      .from('processing_jobs')
      .update({
        status: finalFail ? 'failed' : 'pending',
        retry_count: nextRetry,
        error_message: message,
        locked_by: null,
        locked_at: null,
      })
      .eq('id', job.id);

    if (finalFail) {
      await dispatchNotification(supabase, {
        userId: job.owner_id as string,
        type: 'process_failed',
        title: 'Clipping Job Failed',
        message: `Job "${job.source_title || job.id}" failed after ${nextRetry} attempts: ${message}`,
        metadata: { jobId: job.id },
        fcmServerKey,
      });
    }

    return true;
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function processNextPublishingJob(
  supabase: SupabaseClient,
  encryptionKey: string,
  fcmServerKey?: string
): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const { data: rows } = await supabase
    .from('publishing_jobs')
    .select('*, clips(*), social_accounts(*)')
    .eq('status', 'scheduled')
    .lte('scheduled_at', nowIso)
    .order('scheduled_at', { ascending: true })
    .limit(1);

  const pub = rows?.[0];
  if (!pub) return false;

  const { data: claimed } = await supabase
    .from('publishing_jobs')
    .update({ status: 'publishing' })
    .eq('id', pub.id)
    .eq('status', 'scheduled')
    .select();

  if (!claimed || claimed.length === 0) return false;

  const clip = pub.clips as { id: string; title: string; storage_url: string } | null;
  const account = pub.social_accounts as {
    id: string;
    account_id: string;
    access_token_encrypted: string;
    permissions_granted?: string[];
  } | null;

  if (!clip || !account) {
    await supabase
      .from('publishing_jobs')
      .update({ status: 'failed', error_message: 'Missing clip or connected social account.' })
      .eq('id', pub.id);
    return true;
  }

  try {
    const accessToken = encryptionKey
      ? decryptVaultSecret(account.access_token_encrypted, encryptionKey)
      : account.access_token_encrypted;

    const publisher = getPublisherAdapter(pub.platform as SupportedPublishPlatform);
    const result = await publisher.publish({
      clipId: clip.id,
      clipTitle: clip.title,
      caption: (pub.caption as string) || clip.title,
      hashtags: (pub.hashtags as string[]) || [],
      videoUrl: clip.storage_url,
      accountId: account.account_id,
      accessToken,
      permissionsGranted: account.permissions_granted || [],
    });

    if (!result.success) {
      if (result.requiresReauth) {
        await supabase.from('social_accounts').update({ is_active: false }).eq('id', account.id);
      }

      const nextRetry = Number(pub.retry_count || 0) + 1;
      const exhausted = result.requiresReauth || nextRetry >= MAX_JOB_RETRIES;

      await supabase
        .from('publishing_jobs')
        .update({
          status: exhausted ? 'failed' : 'scheduled',
          retry_count: nextRetry,
          error_message: result.error || 'Publishing failed',
          scheduled_at: exhausted ? pub.scheduled_at : new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        })
        .eq('id', pub.id);

      if (exhausted) {
        await dispatchNotification(supabase, {
          userId: pub.owner_id as string,
          type: 'publish_failed',
          title: `Publish Failed (${pub.platform})`,
          message: result.error || 'Unable to publish clip.',
          metadata: { publishingJobId: pub.id, clipId: clip.id },
          fcmServerKey,
        });
      }
      return true;
    }

    await supabase
      .from('publishing_jobs')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        platform_post_id: result.platformPostId ?? null,
        error_message: null,
      })
      .eq('id', pub.id);

    await supabase.from('clips').update({ status: 'published' }).eq('id', clip.id);
    await recordPublishAnalyticsSnapshot(supabase, clip.id, pub.owner_id as string, pub.platform as string);

    await dispatchNotification(supabase, {
      userId: pub.owner_id as string,
      type: 'clip_published',
      title: 'Clip Published!',
      message: `"${clip.title}" is live on ${(pub.platform as string).replace('_', ' ')}.`,
      metadata: { clipId: clip.id, platform: pub.platform, postId: result.platformPostId },
      fcmServerKey,
    });

    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected publishing error';
    await supabase
      .from('publishing_jobs')
      .update({ status: 'failed', error_message: msg })
      .eq('id', pub.id);
    return true;
  }
}
