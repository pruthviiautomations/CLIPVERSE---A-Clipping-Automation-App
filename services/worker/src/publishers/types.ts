export type SupportedPublishPlatform =
  | 'youtube_shorts'
  | 'tiktok'
  | 'instagram_reels'
  | 'facebook_reels';

export interface PublishRequest {
  clipId: string;
  clipTitle: string;
  caption: string;
  hashtags: string[];
  videoUrl: string;
  localFilePath?: string;
  accountId: string;
  accessToken: string;
  permissionsGranted: string[];
}

export interface PublishResult {
  success: boolean;
  platformPostId?: string;
  error?: string;
  requiresReauth?: boolean;
}

export interface PublisherAdapter {
  readonly platform: SupportedPublishPlatform;
  publish(req: PublishRequest): Promise<PublishResult>;
}
