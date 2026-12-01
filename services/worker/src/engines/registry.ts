import type { ClippingEngineAdapter } from './types.js';
import { NativeClippingEngine } from './nativeEngine.js';
import {
  openShortsAdapter,
  clipSdkAdapter,
  cutawanAdapter,
  supoClipAdapter,
} from './externalAdapters.js';

export interface EngineDbConfig {
  id: string;
  is_enabled: boolean;
  is_primary: boolean;
  is_fallback: boolean;
  quota_used: number;
  quota_limit: number;
}

const ADAPTERS: Record<string, ClippingEngineAdapter> = {
  clipverse_native: new NativeClippingEngine(),
  openshorts: openShortsAdapter,
  clipsdk: clipSdkAdapter,
  cutawan: cutawanAdapter,
  supoclip: supoClipAdapter,
};

export function getEngineAdapter(id: string): ClippingEngineAdapter | undefined {
  return ADAPTERS[id];
}

export function listAllAdapters(): ClippingEngineAdapter[] {
  return Object.values(ADAPTERS);
}

export async function selectActiveEngine(
  requestedEngine: string,
  dbConfigs: EngineDbConfig[]
): Promise<ClippingEngineAdapter> {
  const candidates: string[] = [];

  if (requestedEngine && requestedEngine !== 'auto') {
    candidates.push(requestedEngine);
  }

  const primary = dbConfigs.find(c => c.is_primary && c.is_enabled);
  const fallback = dbConfigs.find(c => c.is_fallback && c.is_enabled);
  if (primary) candidates.push(primary.id);
  if (fallback) candidates.push(fallback.id);
  candidates.push('clipverse_native');

  const uniqueCandidates = [...new Set(candidates)];

  for (const candidateId of uniqueCandidates) {
    const adapter = ADAPTERS[candidateId];
    if (!adapter || !adapter.supportsAutomation) continue;

    const cfg = dbConfigs.find(c => c.id === candidateId);
    if (cfg && !cfg.is_enabled) continue;
    if (cfg && cfg.quota_limit > 0 && cfg.quota_used >= cfg.quota_limit) continue;

    const health = await adapter.healthCheck();
    if (health.ok) return adapter;
  }

  throw new Error('No healthy, enabled clipping engine with available quota is currently ready.');
}
