import type { AnalyticsRequest, AnalyticsResult, PublisherAdapter, PublishRequest, PublishResult } from './types.js';

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

async function fetchMetaAnalytics(req: AnalyticsRequest, metrics: string): Promise<AnalyticsResult> {
  const response = await fetch(`${GRAPH_BASE}/${encodeURIComponent(req.platformPostId)}/insights?metric=${metrics}&access_token=${encodeURIComponent(req.accessToken)}`);
  if (!response.ok) throw new Error(`Meta analytics failed (HTTP ${response.status}).`);
  const body = (await response.json()) as { data?: Array<{ name?: string; values?: Array<{ value?: number }> }> };
  const values = new Map((body.data || []).map(item => [item.name || '', Number(item.values?.[0]?.value || 0)]));
  return {
    supported: true,
    views: values.get('plays') ?? values.get('views') ?? values.get('reach') ?? 0,
    likes: values.get('likes') ?? 0,
    comments: values.get('comments') ?? 0,
    shares: values.get('shares') ?? 0,
    watchTimeSeconds: 0,
  };
}

export class InstagramReelsPublisher implements PublisherAdapter {
  readonly platform = 'instagram_reels' as const;

  fetchAnalytics(req: AnalyticsRequest): Promise<AnalyticsResult> {
    return fetchMetaAnalytics(req, 'plays,likes,comments,shares,reach');
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    if (!req.accessToken || !req.accountId) {
      return { success: false, requiresReauth: true, error: 'Instagram Business/Creator account credentials missing.' };
    }

    if (
      req.permissionsGranted.length > 0 &&
      !req.permissionsGranted.includes('instagram_content_publish')
    ) {
      return {
        success: false,
        requiresReauth: true,
        error: 'Missing Meta Graph API permission: instagram_content_publish.',
      };
    }

    try {
      const captionText = `${req.caption}\n\n${req.hashtags.join(' ')}`.trim();

      // Step 1: Create Reels media container
      const createRes = await fetch(`${GRAPH_BASE}/${req.accountId}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'REELS',
          video_url: req.videoUrl,
          caption: captionText,
          share_to_feed: true,
          access_token: req.accessToken,
        }),
      });

      const createBody = (await createRes.json()) as { id?: string; error?: { message?: string; code?: number } };
      if (!createRes.ok || !createBody.id) {
        const isAuth = createRes.status === 401 || createBody.error?.code === 190;
        return {
          success: false,
          requiresReauth: isAuth,
          error: createBody.error?.message || `Instagram container creation failed (HTTP ${createRes.status}).`,
        };
      }

      // Step 2: Publish container
      const publishRes = await fetch(`${GRAPH_BASE}/${req.accountId}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creation_id: createBody.id,
          access_token: req.accessToken,
        }),
      });

      const publishBody = (await publishRes.json()) as { id?: string; error?: { message?: string } };
      if (!publishRes.ok || !publishBody.id) {
        return {
          success: false,
          error: publishBody.error?.message || `Instagram publish failed (HTTP ${publishRes.status}).`,
        };
      }

      return { success: true, platformPostId: publishBody.id };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected Instagram Reels error.',
      };
    }
  }
}

export class FacebookReelsPublisher implements PublisherAdapter {
  readonly platform = 'facebook_reels' as const;

  fetchAnalytics(req: AnalyticsRequest): Promise<AnalyticsResult> {
    return fetchMetaAnalytics(req, 'views,likes,comments,shares');
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    if (!req.accessToken || !req.accountId) {
      return { success: false, requiresReauth: true, error: 'Facebook Page access token missing.' };
    }

    try {
      const description = `${req.caption}\n\n${req.hashtags.join(' ')}`.trim();

      const res = await fetch(`${GRAPH_BASE}/${req.accountId}/videos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_url: req.videoUrl,
          description,
          title: req.clipTitle,
          access_token: req.accessToken,
        }),
      });

      const body = (await res.json()) as { id?: string; error?: { message?: string; code?: number } };
      if (!res.ok || !body.id) {
        const isAuth = res.status === 401 || body.error?.code === 190;
        return {
          success: false,
          requiresReauth: isAuth,
          error: body.error?.message || `Facebook Reels publish failed (HTTP ${res.status}).`,
        };
      }

      return { success: true, platformPostId: body.id };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unexpected Facebook Reels error.',
      };
    }
  }
}
