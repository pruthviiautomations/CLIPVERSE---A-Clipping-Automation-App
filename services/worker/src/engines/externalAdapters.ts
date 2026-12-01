import type { ClippingEngineAdapter, EngineApiStatus, EngineExecutionInput, GeneratedClipArtifact } from './types.js';

class UnverifiedExternalEngine implements ClippingEngineAdapter {
  readonly supportsAutomation = false;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly apiStatus: EngineApiStatus,
    private readonly reason: string
  ) {}

  async healthCheck() {
    return { ok: false, reason: this.reason };
  }

  async generateClips(_input: EngineExecutionInput): Promise<GeneratedClipArtifact[]> {
    throw new Error(`${this.name} cannot execute automated jobs: ${this.reason}`);
  }
}

export const openShortsAdapter = new UnverifiedExternalEngine(
  'openshorts',
  'OpenShorts',
  'manual_only',
  'Provider does not expose a verified public automation REST API; marked manual/unavailable for automated runs.'
);

export const clipSdkAdapter = new UnverifiedExternalEngine(
  'clipsdk',
  'ClipSDK',
  'unverified',
  'Official API endpoints and SDK documentation have not been verified for automated server integration.'
);

export const cutawanAdapter = new UnverifiedExternalEngine(
  'cutawan',
  'Cutawan',
  'unverified',
  'Future candidate adapter; automated API integration unavailable until verified.'
);

export const supoClipAdapter = new UnverifiedExternalEngine(
  'supoclip',
  'SupoClip',
  'unverified',
  'Future candidate adapter; pending exact product and official API verification.'
);
