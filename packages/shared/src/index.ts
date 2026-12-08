/**
 * CLIPVERSE Shared Domain Models & Types
 */

export enum VideoSourceType {
  DIRECT_UPLOAD = 'DIRECT_UPLOAD',
  YOUTUBE_URL = 'YOUTUBE_URL',
  VIMEO_URL = 'VIMEO_URL',
  HTTP_STREAM = 'HTTP_STREAM',
}

export enum ProcessingJobStatus {
  PENDING = 'PENDING',
  DOWNLOADING = 'DOWNLOADING',
  EXTRACTING_AUDIO = 'EXTRACTING_AUDIO',
  TRANSCRIBING = 'TRANSCRIBING',
  ANALYZING_HIGHLIGHTS = 'ANALYZING_HIGHLIGHTS',
  CROPPING_AND_REFRAMING = 'CROPPING_AND_REFRAMING',
  GENERATING_CAPTIONS = 'GENERATING_CAPTIONS',
  RENDERING = 'RENDERING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum SocialPlatform {
  YOUTUBE_SHORTS = 'YOUTUBE_SHORTS',
  INSTAGRAM_REELS = 'INSTAGRAM_REELS',
  TIKTOK = 'TIKTOK',
  FACEBOOK_REELS = 'FACEBOOK_REELS',
}

export type ClipContentMode = 'general' | 'gaming';

export enum PublishStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  PUBLISHING = 'PUBLISHING',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
}

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speakerId?: string;
}

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  speakerId?: string;
  words: WordTimestamp[];
}

export interface HighlightCandidate {
  id: string;
  startTime: number;
  endTime: number;
  duration: number;
  hookScore: number;
  viralityScore: number;
  headline: string;
  summary: string;
  suggestedHashtags: string[];
  suggestedPlatforms: SocialPlatform[];
}

export interface RenderJobPayload {
  clipId: string;
  sourceVideoUrl: string;
  startTime: number;
  endTime: number;
  aspectRatio: '9:16' | '1:1' | '16:9';
  applyDynamicCaptions: boolean;
  captionStyle?: {
    fontSize: number;
    fontFamily: string;
    highlightColor: string;
    textColor: string;
    position: 'bottom' | 'middle' | 'top';
  };
}

export interface ClipMetadata {
  id: string;
  videoId: string;
  title: string;
  description: string;
  tags: string[];
  durationSeconds: number;
  aspectRatio: string;
  storageUrl: string;
  thumbnailUrl: string;
  createdAt: string;
  updatedAt: string;
}
