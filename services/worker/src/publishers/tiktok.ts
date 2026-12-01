import type { PublisherAdapter, PublishRequest, PublishResult } from './types.js';

export class TikTokPublisher implements PublisherAdapter {
  readonly platform = 'tiktok' as const;

  async publish(req: PublishRequest): Promise<PublishResult> {
    if (!req.accessToken) {
      return { success: false, requiresReauth: true, error: 'TikTok OAuth access token missing.' };
    }

    if (
      req.permissionsGranted.length > 0 &&
      !req.permissionsGranted.includes('video.publish')
    ) {
      return {
        success: false,
        requiresReauth: true,
        error: 'Missing TikTok Content Posting API scope: video.publish (requires TikTok app review).',
      };
    }

    try {
      const captionText = `${req.caption} ${req.hashtags.join(' ')}`.trim().slice(0, 2200);
      const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${req.accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: {
            title: captionText,
            privacy_level: 'PUBLIC_TO_EVERYONE',
            disable_duet: false,
            disable_comment: false,
            disable_stitch: false,
          },
          source_info: {
            source: 'PULL_FROM_URL',
            video_url: req.videoUrl,
          },
        }),
      });

      const body = (await res.json()) as {
        data?: { publish_id?: string };
        error?: { code?: string; message?: string };
      };

      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          requiresReauth: true,
          error: body.error?.message || `TikTok authorization failed (HTTP ${res.status}).`,
        };
      }

      if (!res.ok || (body.error?.code && body.error.code !== 'ok')) {
        return {
          success: false,
          error: body.error?.message || `TikTok publish failed (HTTP ${res.status}).`,
        };
      }

      return { success: true, platformPostId: body.data?.publish_id };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected TikTok publishing error.',
      };
    }
  }
}
