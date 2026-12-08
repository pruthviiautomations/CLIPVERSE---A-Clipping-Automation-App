import {
  isUpdateAvailable,
  parseRelease,
  type GitHubRelease,
  type LocalBuild,
  type ReleaseInfo,
} from './core';

export const UPDATE_REPO = 'pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App';
export const UPDATE_TAG = 'debug-latest';

/** Automatic checks are cheap but not free; GitHub allows 60 anonymous API calls/h. */
export const AUTO_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

const AUTO_KEY = 'cv_update_auto';
const LAST_CHECK_KEY = 'cv_update_last_check';
const DISMISSED_KEY = 'cv_update_dismissed';

export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
export const APK_ASSET = `CLIPVERSE-debug-v${APP_VERSION}.apk`;
export const BUILD_COMMIT = typeof __BUILD_COMMIT__ !== 'undefined' ? __BUILD_COMMIT__ : 'dev';
export const BUILD_NUMBER = typeof __BUILD_NUMBER__ !== 'undefined' ? __BUILD_NUMBER__ : '';
export const BUILD_TIME = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '';

export const CURRENT_BUILD: LocalBuild & { version: string; number: string } = {
  version: APP_VERSION,
  number: BUILD_NUMBER,
  commit: BUILD_COMMIT,
  builtAt: BUILD_TIME,
};

export function readAutoCheck(): boolean {
  try {
    const stored = localStorage.getItem(AUTO_KEY);
    return stored === null ? true : stored === '1';
  } catch {
    return true;
  }
}

export function writeAutoCheck(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_KEY, enabled ? '1' : '0');
  } catch {
    /* storage disabled — the toggle simply will not persist */
  }
}

export function readLastCheck(): number | null {
  try {
    const raw = localStorage.getItem(LAST_CHECK_KEY);
    const time = raw ? Number(raw) : NaN;
    return Number.isFinite(time) && time > 0 ? time : null;
  } catch {
    return null;
  }
}

export function writeLastCheck(time: number): void {
  try {
    localStorage.setItem(LAST_CHECK_KEY, String(time));
  } catch {
    /* ignore */
  }
}

export function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

export function writeDismissed(key: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, key);
  } catch {
    /* ignore */
  }
}

/** Stable identity for a release, used to remember "Later" per build. */
export function releaseKey(release: ReleaseInfo | null): string {
  if (!release) return '';
  return release.commit || release.updatedAt || release.tag;
}

export interface CheckResult {
  release: ReleaseInfo | null;
  updateAvailable: boolean;
  error: string | null;
}

/**
 * Reads the public release metadata from the GitHub API.
 *
 * No token is used: the endpoint is public and the payload contains no secrets.
 */
export async function fetchLatestRelease(signal?: AbortSignal): Promise<CheckResult> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${UPDATE_REPO}/releases/tags/${UPDATE_TAG}`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        signal,
      }
    );

    if (response.status === 404) {
      // No release yet: not an error, simply nothing to update to.
      return { release: null, updateAvailable: false, error: null };
    }

    if (response.status === 403 || response.status === 429) {
      return {
        release: null,
        updateAvailable: false,
        error: 'GitHub is rate-limiting update checks. Try again in a few minutes.',
      };
    }

    if (!response.ok) {
      return {
        release: null,
        updateAvailable: false,
        error: `Update server responded with ${response.status}.`,
      };
    }

    const payload = (await response.json()) as GitHubRelease;
    const release = parseRelease(payload, APK_ASSET);
    return {
      release,
      updateAvailable: isUpdateAvailable(CURRENT_BUILD, release),
      error: null,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { release: null, updateAvailable: false, error: null };
    }
    return {
      release: null,
      updateAvailable: false,
      error: 'Could not reach GitHub. Check your connection and try again.',
    };
  }
}
