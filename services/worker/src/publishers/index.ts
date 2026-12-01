import type { PublisherAdapter, SupportedPublishPlatform } from './types.js';
import { YouTubeShortsPublisher } from './youtube.js';
import { TikTokPublisher } from './tiktok.js';
import { InstagramReelsPublisher, FacebookReelsPublisher } from './meta.js';

const PUBLISHERS: Record<SupportedPublishPlatform, PublisherAdapter> = {
  youtube_shorts: new YouTubeShortsPublisher(),
  tiktok: new TikTokPublisher(),
  instagram_reels: new InstagramReelsPublisher(),
  facebook_reels: new FacebookReelsPublisher(),
};

export function getPublisherAdapter(platform: SupportedPublishPlatform): PublisherAdapter {
  const adapter = PUBLISHERS[platform];
  if (!adapter) {
    throw new Error(`Unsupported publishing platform: ${platform}`);
  }
  return adapter;
}

export type { PublisherAdapter, PublishRequest, PublishResult, SupportedPublishPlatform } from './types.js';
