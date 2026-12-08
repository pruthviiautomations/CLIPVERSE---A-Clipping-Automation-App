import { readFile } from 'node:fs/promises';
import type { AnalyticsRequest, AnalyticsResult, PublisherAdapter, PublishRequest, PublishResult } from './types.js';

export class YouTubeShortsPublisher implements PublisherAdapter {
  readonly platform = 'youtube_shorts' as const;

  async fetchAnalytics(req: AnalyticsRequest): Promise<AnalyticsResult> {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(req.platformPostId)}`,
      { headers: { Authorization: `Bearer ${req.accessToken}` } }
    );
    if (!response.ok) throw new Error(`YouTube analytics failed (HTTP ${response.status}).`);
    const body = (await response.json()) as {
      items?: Array<{ statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } }>;
    };
    const stats = body.items?.[0]?.statistics;
    if (!stats) return { supported: true, views: 0, likes: 0, comments: 0, shares: 0, watchTimeSeconds: 0 };
    return {
      supported: true,
      views: Number(stats.viewCount || 0),
      likes: Number(stats.likeCount || 0),
      comments: Number(stats.commentCount || 0),
      shares: 0,
      watchTimeSeconds: 0,
    };
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    if (!req.accessToken) {
      return { success: false, requiresReauth: true, error: 'YouTube OAuth access token missing.' };
    }

    if (
      req.permissionsGranted.length > 0 &&
      !req.permissionsGranted.some(s => s.includes('youtube.upload'))
    ) {
      return {
        success: false,
        requiresReauth: true,
        error: 'Missing required YouTube scope: https://www.googleapis.com/auth/youtube.upload',
      };
    }

    try {
      const metadata = {
        snippet: {
          title: `${req.clipTitle.slice(0, 85)} #Shorts`,
          description: `${req.caption}\n\n${req.hashtags.join(' ')}`.trim(),
          categoryId: '20', // Gaming
          tags: req.hashtags.map(h => h.replace(/^#/, '')),
        },
        status: {
          privacyStatus: 'public',
          selfDeclaredMadeForKids: false,
        },
      };

      const initRes = await fetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${req.accessToken}`,
            'Content-Type': 'application/json; charset=UTF-8',
            'X-Upload-Content-Type': 'video/mp4',
          },
          body: JSON.stringify(metadata),
        }
      );

      if (initRes.status === 401 || initRes.status === 403) {
        return {
          success: false,
          requiresReauth: true,
          error: `YouTube authorization failed (HTTP ${initRes.status}). Reconnect YouTube account.`,
        };
      }

      if (!initRes.ok) {
        const msg = await initRes.text();
        return { success: false, error: `YouTube upload init failed (${initRes.status}): ${msg}` };
      }

      const uploadUrl = initRes.headers.get('location');
      if (!uploadUrl) {
        return { success: false, error: 'YouTube API did not return a resumable upload URL.' };
      }

      const videoBytes = req.localFilePath
        ? await readFile(req.localFilePath)
        : Buffer.from(await (await fetch(req.videoUrl)).arrayBuffer());

      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'video/mp4' },
        body: videoBytes,
      });

      if (!uploadRes.ok) {
        const msg = await uploadRes.text();
        return { success: false, error: `YouTube binary upload failed (${uploadRes.status}): ${msg}` };
      }

      const uploaded = (await uploadRes.json()) as { id?: string };
      return { success: true, platformPostId: uploaded.id };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected YouTube publishing error.',
      };
    }
  }
}
