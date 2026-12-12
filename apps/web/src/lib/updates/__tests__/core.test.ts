import { describe, expect, it } from 'vitest';
import {
  extractApkVersion,
  formatRelativeTime,
  isUpdateAvailable,
  parseCommit,
  parseRelease,
  sameCommit,
  shortCommit,
} from '../core';
import type { GitHubRelease } from '../core';

const RELEASE: GitHubRelease = {
  tag_name: 'debug-latest',
  name: 'CLIPVERSE Debug APK (Latest)',
  html_url: 'https://github.com/example/releases/tag/debug-latest',
  published_at: '2026-12-08T05:00:00Z',
  body: [
    'Automatic build of `main`.',
    '',
    'Commit: 0123456789abcdef0123456789abcdef01234567',
    'Build: #57',
    '',
    'Install this APK over the previous one — Android keeps the app\'s data.',
  ].join('\n'),
  assets: [
    {
      name: 'CLIPVERSE-debug-v0.1.0.apk',
      browser_download_url: 'https://github.com/example/releases/download/debug-latest/CLIPVERSE-debug-v0.1.0.apk',
      updated_at: '2026-12-08T05:02:00Z',
      size: 5_200_000,
    },
    {
      name: 'frame.png',
      browser_download_url: 'https://github.com/example/frame.png',
      updated_at: '2026-12-08T04:00:00Z',
    },
  ],
};

describe('parseCommit', () => {
  it('reads the CI marker in any case', () => {
    expect(parseCommit('commit: ABCDEF1234567')).toBe('abcdef1234567');
    expect(parseCommit('Build commit = deadbeefcafe')).toBe('deadbeefcafe');
  });

  it('ignores prose and short hashes', () => {
    expect(parseCommit('No marker here')).toBeNull();
    expect(parseCommit('Commit: abc12')).toBeNull();
    expect(parseCommit(undefined)).toBeNull();
  });
});

describe('extractApkVersion', () => {
  it('extracts version from versioned APK filename', () => {
    expect(extractApkVersion('CLIPVERSE-debug-v0.1.0.apk')).toBe('0.1.0');
    expect(extractApkVersion('CLIPVERSE-debug-v1.2.3.apk')).toBe('1.2.3');
    expect(extractApkVersion('CLIPVERSE-debug-v2.0.0-beta.1.apk')).toBe('2.0.0-beta.1');
  });

  it('returns null for non-matching filenames', () => {
    expect(extractApkVersion('frame.png')).toBeNull();
    expect(extractApkVersion('clipverse-debug.apk')).toBeNull();
    expect(extractApkVersion('CLIPVERSE-release-v1.0.0.apk')).toBeNull();
    expect(extractApkVersion('not-an-apk.txt')).toBeNull();
  });
});

describe('parseRelease', () => {
  it('selects the versioned APK asset and its upload time', () => {
    const release = parseRelease(RELEASE);
    expect(release.downloadUrl).toContain('CLIPVERSE-debug-v0.1.0.apk');
    expect(release.downloadName).toBe('CLIPVERSE-debug-v0.1.0.apk');
    expect(release.version).toBe('0.1.0');
    expect(release.updatedAt).toBe('2026-12-08T05:02:00.000Z');
    expect(release.commit).toBe('0123456789abcdef0123456789abcdef01234567');
  });

  it('strips build metadata from human notes', () => {
    const release = parseRelease(RELEASE);
    expect(release.notes).toContain('Automatic build');
    expect(release.notes).toContain('keeps the app');
    expect(release.notes).not.toContain('Commit:');
    expect(release.notes).not.toContain('Build: #');
  });

  it('handles a release without any APK asset', () => {
    const release = parseRelease({ ...RELEASE, assets: [RELEASE.assets![1]] });
    expect(release.downloadUrl).toBeNull();
    expect(release.downloadName).toBe('');
    expect(release.version).toBeNull();
  });

  it('picks the newest version when multiple APKs exist', () => {
    const release = parseRelease({
      ...RELEASE,
      assets: [
        { name: 'CLIPVERSE-debug-v0.1.0.apk', browser_download_url: 'https://example.com/v0.1.0.apk', updated_at: '2026-12-08T05:02:00Z' },
        { name: 'CLIPVERSE-debug-v0.2.0.apk', browser_download_url: 'https://example.com/v0.2.0.apk', updated_at: '2026-12-08T06:00:00Z' },
        { name: 'CLIPVERSE-debug-v1.0.0.apk', browser_download_url: 'https://example.com/v1.0.0.apk', updated_at: '2026-12-08T07:00:00Z' },
        { name: 'frame.png', browser_download_url: 'https://example.com/frame.png' },
      ],
    });
    expect(release.downloadName).toBe('CLIPVERSE-debug-v1.0.0.apk');
    expect(release.version).toBe('1.0.0');
    expect(release.downloadUrl).toContain('v1.0.0.apk');
  });

  it('falls back to legacy clipverse-debug.apk when no versioned assets', () => {
    const release = parseRelease({
      ...RELEASE,
      assets: [
        { name: 'clipverse-debug.apk', browser_download_url: 'https://example.com/legacy.apk', updated_at: '2026-12-08T05:02:00Z' },
        { name: 'frame.png', browser_download_url: 'https://example.com/frame.png' },
      ],
    });
    expect(release.downloadName).toBe('clipverse-debug.apk');
    expect(release.downloadUrl).toContain('legacy.apk');
    expect(release.version).toBeNull();
  });

  it('returns null downloadUrl when no valid APK at all', () => {
    const release = parseRelease({
      ...RELEASE,
      assets: [
        { name: 'frame.png', browser_download_url: 'https://example.com/frame.png' },
        { name: 'README.txt', browser_download_url: 'https://example.com/readme.txt' },
      ],
    });
    expect(release.downloadUrl).toBeNull();
    expect(release.downloadName).toBe('');
    expect(release.version).toBeNull();
  });
});

describe('isUpdateAvailable', () => {
  const release = parseRelease(RELEASE);

  it('is false when the running build is the same version and commit', () => {
    expect(
      isUpdateAvailable(
        { version: '0.1.0', commit: '0123456', builtAt: '2026-12-08T04:58:00Z' },
        release
      )
    ).toBe(false);
  });

  it('is true when the published version is newer', () => {
    const newerRelease = parseRelease({
      ...RELEASE,
      assets: [{ name: 'CLIPVERSE-debug-v0.2.0.apk', browser_download_url: 'https://example.com/v0.2.0.apk', updated_at: '2026-12-08T05:02:00Z' }],
    });
    expect(
      isUpdateAvailable({ version: '0.1.0', commit: '0123456' }, newerRelease)
    ).toBe(true);
  });

  it('is false when the running version is newer', () => {
    const olderRelease = parseRelease({
      ...RELEASE,
      assets: [{ name: 'CLIPVERSE-debug-v0.1.0.apk', browser_download_url: 'https://example.com/v0.1.0.apk', updated_at: '2026-12-08T05:02:00Z' }],
    });
    expect(
      isUpdateAvailable({ version: '0.2.0', commit: '0123456' }, olderRelease)
    ).toBe(false);
  });

  it('is true when same version but newer commit', () => {
    const newerCommitRelease = parseRelease({
      ...RELEASE,
      body: 'Commit: abcdef0123456789abcdef0123456789abcdef01',
      assets: [{ name: 'CLIPVERSE-debug-v0.1.0.apk', browser_download_url: 'https://example.com/v0.1.0.apk', updated_at: '2026-12-08T05:02:00Z' }],
    });
    expect(
      isUpdateAvailable({ version: '0.1.0', commit: '0123456' }, newerCommitRelease)
    ).toBe(true);
  });

  it('is false when the running build is newer (develop build)', () => {
    expect(
      isUpdateAvailable(
        { version: '0.1.0', commit: 'fedcba9', builtAt: '2026-12-09T00:00:00Z' },
        release
      )
    ).toBe(false);
  });

  it('falls back to timestamps when the commit is unknown', () => {
    expect(
      isUpdateAvailable({ version: '0.1.0', commit: 'dev', builtAt: '2026-12-01T00:00:00Z' }, release)
    ).toBe(true);
    expect(
      isUpdateAvailable({ version: '0.1.0', commit: 'dev', builtAt: '2026-12-08T05:01:30Z' }, release)
    ).toBe(false);
  });

  it('is false without a release', () => {
    expect(isUpdateAvailable({ version: '0.1.0', commit: '0123456' }, null)).toBe(false);
  });
});

describe('sameCommit / shortCommit', () => {
  it('compares 7-char and 40-char SHAs by prefix', () => {
    expect(sameCommit('0123456', '0123456789abcdef')).toBe(true);
    expect(sameCommit('0123456789abcdef', '0123456')).toBe(true);
    expect(sameCommit('0123456', '0123457')).toBe(false);
  });

  it('shortens long SHAs only', () => {
    expect(shortCommit('0123456789abcdef')).toBe('0123456');
    expect(shortCommit('abc')).toBe('abc');
    expect(shortCommit(null)).toBe('');
  });
});

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');

  it('describes recent checks', () => {
    expect(formatRelativeTime(null, now)).toBe('never');
    expect(formatRelativeTime(now - 10_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(formatRelativeTime(now - 3 * 60 * 60_000, now)).toBe('3 h ago');
    expect(formatRelativeTime(now - 2 * 24 * 60 * 60_000, now)).toBe('2 d ago');
  });
});