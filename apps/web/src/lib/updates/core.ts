/**
 * Pure helpers for the update checker.
 *
 * Kept free of import.meta / globals so they can be unit-tested in Node and
 * reused by the GitHub Actions build.
 */

export interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  updated_at?: string | null;
  size?: number;
}

export interface GitHubRelease {
  tag_name: string;
  name?: string | null;
  body?: string | null;
  html_url?: string;
  published_at?: string | null;
  created_at?: string | null;
  assets?: GitHubReleaseAsset[] | null;
}

export interface ReleaseInfo {
  tag: string;
  title: string;
  notes: string;
  releaseUrl: string;
  downloadUrl: string | null;
  downloadName: string;
  publishedAt: string | null;
  updatedAt: string | null;
  commit: string | null;
  /** Version parsed from the APK filename (e.g. "0.2.0" from "CLIPVERSE-debug-v0.2.0.apk"). */
  version: string | null;
}

/** Matches the `Commit: <sha>` line written by the Android release workflow. */
const COMMIT_LINE = /^\s*(?:commit|build commit)\s*[:=]\s*([0-9a-f]{7,40})\s*$/im;

/** Metadata lines that are useful to the checker but noise for a human. */
const MACHINE_LINE = /^\s*(?:commit|build commit|build|workflow run)\s*[:=].*$/gim;

/** Matches CLIPVERSE-debug-v<semver>.apk and captures the version. */
const VERSIONED_APK_PATTERN = /^CLIPVERSE-debug-v(\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?)\.apk$/i;

/** Matches the legacy clipverse-debug.apk filename. */
const LEGACY_APK_PATTERN = /^clipverse-debug\.apk$/i;

export function parseCommit(text?: string | null): string | null {
  if (!text) return null;
  const match = COMMIT_LINE.exec(text);
  return match ? match[1].toLowerCase() : null;
}

export function shortCommit(commit?: string | null): string {
  if (!commit) return '';
  return commit.length > 7 ? commit.slice(0, 7) : commit;
}

/** Case-insensitive prefix comparison: CI writes 40 chars, the app bakes 7. */
export function sameCommit(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (left.length < 7 || right.length < 7) return left === right;
  return left.startsWith(right) || right.startsWith(left);
}

/**
 * Parse a semver string into comparable parts.
 * Returns null if not a valid semver.
 */
function parseSemver(version: string): { major: number; minor: number; patch: number } | null {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
  if (!match) return null;
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3], 10),
  };
}

/** Compare two semver strings. Returns -1, 0, or 1. */
function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  return pa.patch - pb.patch;
}

/** Extract the version from a versioned APK filename, or null if not matched. */
export function extractApkVersion(assetName: string): string | null {
  const match = VERSIONED_APK_PATTERN.exec(assetName);
  if (match) return match[1];
  return null;
}

function cleanNotes(body?: string | null): string {
  if (!body) return '';
  const text = body
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(MACHINE_LINE, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= 420) return text;
  return `${text.slice(0, 417).trimEnd()}…`;
}

function parseTime(value?: string | null): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

/**
 * Find the best APK asset in a release.
 *
 * 1. Finds assets matching CLIPVERSE-debug-v<semver>.apk
 * 2. Extracts the version from each filename
 * 3. Selects the newest valid semver version
 * 4. Falls back to legacy clipverse-debug.apk if no versioned assets
 * 5. Returns null if no valid APK found
 */
function findBestApkAsset(
  assets: GitHubReleaseAsset[]
): { asset: GitHubReleaseAsset; version: string | null } | null {
  const versionedAssets: Array<{ asset: GitHubReleaseAsset; version: string }> = [];

  for (const asset of assets) {
    const version = extractApkVersion(asset.name);
    if (version) {
      versionedAssets.push({ asset, version });
    }
  }

  if (versionedAssets.length > 0) {
    // Sort by version descending, pick the newest
    versionedAssets.sort((a, b) => compareSemver(b.version, a.version));
    return versionedAssets[0];
  }

  // Legacy fallback: clipverse-debug.apk
  const legacy = assets.find(asset => LEGACY_APK_PATTERN.test(asset.name));
  if (legacy) {
    return { asset: legacy, version: null };
  }

  return null;
}

export function parseRelease(payload: GitHubRelease): ReleaseInfo {
  const assets = Array.isArray(payload.assets) ? payload.assets : [];
  const best = findBestApkAsset(assets);
  const apk = best?.asset ?? null;
  const updatedTimes = assets
    .map(asset => parseTime(asset.updated_at))
    .filter((time): time is number => time !== null);

  return {
    tag: payload.tag_name,
    title: (payload.name || '').trim() || payload.tag_name,
    notes: cleanNotes(payload.body),
    releaseUrl: payload.html_url || '',
    downloadUrl: apk?.browser_download_url ?? null,
    downloadName: apk?.name ?? '',
    publishedAt: payload.published_at ?? payload.created_at ?? null,
    updatedAt:
      updatedTimes.length > 0
        ? new Date(Math.max(...updatedTimes)).toISOString()
        : payload.published_at ?? payload.created_at ?? null,
    commit: parseCommit(payload.body),
    version: best?.version ?? null,
  };
}

export interface LocalBuild {
  commit?: string | null;
  builtAt?: string | null;
  version?: string | null;
}

/**
 * True when the published build is newer than the one running.
 *
 * Comparison logic:
 * 1. If both versions are valid semver, compare versions first.
 * 2. If versions are equal, compare commits.
 * 3. If commits are equal, no update.
 * 4. Fall back to timestamps when versions/commits are unknown.
 */
export function isUpdateAvailable(local: LocalBuild, release: ReleaseInfo | null): boolean {
  if (!release) return false;

  const localVersion = local.version;
  const releaseVersion = release.version;
  const localCommit = local.commit?.trim().toLowerCase();
  const releaseCommit = release.commit?.trim().toLowerCase();
  const releaseTime = parseTime(release.updatedAt ?? release.publishedAt);
  const buildTime = parseTime(local.builtAt);

  // Both versions available: compare semver
  if (localVersion && releaseVersion) {
    const versionCmp = compareSemver(releaseVersion, localVersion);
    if (versionCmp > 0) return true; // release is newer
    if (versionCmp < 0) return false; // local is newer
    // Versions equal: fall through to commit comparison
  }

  // Commit comparison (primary signal for same-version builds)
  if (
    localCommit &&
    releaseCommit &&
    localCommit !== 'dev' &&
    releaseCommit !== 'dev' &&
    localCommit.length >= 7 &&
    releaseCommit.length >= 7
  ) {
    if (sameCommit(localCommit, releaseCommit)) return false;
    if (releaseTime !== null && buildTime !== null) return releaseTime > buildTime;
    return true;
  }

  // Timestamp fallback
  if (releaseTime !== null && buildTime !== null) {
    // The release asset is uploaded a minute or two after the APK is compiled;
    // ignore that window so a freshly installed build is not "outdated".
    return releaseTime > buildTime + 60_000;
  }

  return false;
}

export function formatRelativeTime(value: number | string | null | undefined, now = Date.now()): string {
  if (value === null || value === undefined || value === '') return 'never';
  const time = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(time)) return 'never';

  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  const months = Math.round(days / 30);
  return `${months} mo ago`;
}