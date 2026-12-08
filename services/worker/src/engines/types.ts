import type { ClipContentMode, HighlightCandidate } from '@clipverse/shared';

export type EngineApiStatus = 'available' | 'manual_only' | 'unverified';

export interface EngineExecutionInput {
  jobId: string;
  localVideoPath: string;
  workDir: string;
  targetAspectRatio: '9:16' | '1:1' | '16:9';
  minDurationSec: number;
  maxDurationSec: number;
  watermarkText?: string;
  applyCaptions: boolean;
  openaiApiKey?: string;
  contentMode?: ClipContentMode;
  gameTitle?: string;
}

export interface GeneratedClipArtifact {
  localFilePath: string;
  localThumbnailPath: string;
  durationSeconds: number;
  fileSizeBytes: number;
  contentHash: string;
  highlight: HighlightCandidate;
}

export interface ClippingEngineAdapter {
  readonly id: string;
  readonly name: string;
  readonly apiStatus: EngineApiStatus;
  readonly supportsAutomation: boolean;
  healthCheck(): Promise<{ ok: boolean; reason?: string }>;
  generateClips(input: EngineExecutionInput): Promise<GeneratedClipArtifact[]>;
}
