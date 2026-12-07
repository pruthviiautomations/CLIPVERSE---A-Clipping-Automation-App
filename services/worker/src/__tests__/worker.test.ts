import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { getEngineAdapter, listAllAdapters } from '../engines/registry.js';
import { buildSrtFromWords } from '../pipeline/ai.js';
import { getPublisherAdapter } from '../publishers/index.js';
import { extractYouTubeChannelId, parseYouTubeRssEntries } from '../services/discovery.js';
import { decryptVaultSecret } from '../services/vault.js';

describe('Clipping Engine Registry', () => {
  it('registers native engine and external candidate adapters', () => {
    const ids = listAllAdapters().map(a => a.id);
    expect(ids).toContain('clipverse_native');
    expect(ids).toContain('openshorts');
    expect(ids).toContain('clipsdk');
    expect(ids).toContain('cutawan');
    expect(ids).toContain('supoclip');
  });

  it('marks unverified external engines as unsupported for automation', async () => {
    const openShorts = getEngineAdapter('openshorts');
    expect(openShorts?.supportsAutomation).toBe(false);
    expect(openShorts?.apiStatus).toBe('manual_only');
    await expect(
      openShorts!.generateClips({
        jobId: 'j1',
        localVideoPath: '/tmp/v.mp4',
        workDir: '/tmp',
        targetAspectRatio: '9:16',
        minDurationSec: 20,
        maxDurationSec: 60,
        applyCaptions: true,
      })
    ).rejects.toThrow(/cannot execute automated jobs/i);
  });
});

describe('SRT Subtitle Generation', () => {
  it('formats word timestamps relative to clip start', () => {
    const srt = buildSrtFromWords(
      [
        { word: 'Clutch', start: 10.0, end: 10.4, confidence: 0.99 },
        { word: 'victory', start: 10.5, end: 11.0, confidence: 0.99 },
        { word: 'in', start: 11.1, end: 11.3, confidence: 0.99 },
        { word: 'GTA', start: 11.4, end: 11.9, confidence: 0.99 },
      ],
      10,
      20,
      2
    );

    expect(srt).toContain('00:00:00,000 --> 00:00:01,000');
    expect(srt).toContain('CLUTCH VICTORY');
    expect(srt).toContain('IN GTA');
  });
});

describe('YouTube RSS Discovery Parser', () => {
  it('extracts channel ID and parses video entries cleanly', () => {
    expect(extractYouTubeChannelId('https://www.youtube.com/channel/UC12345_abcDE')).toBe('UC12345_abcDE');

    const sampleXml = `
      <feed>
        <entry>
          <yt:videoId>dQw4w9WgXcQ</yt:videoId>
          <title>GTA 6 Gameplay Highlights</title>
        </entry>
      </feed>
    `;
    const entries = parseYouTubeRssEntries(sampleXml);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      videoId: 'dQw4w9WgXcQ',
      title: 'GTA 6 Gameplay Highlights',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
  });
});

describe('AES-256-GCM Vault Decryption', () => {
  it('decrypts secrets encrypted with matching WebCrypto AES-GCM layout', () => {
    const master = 'super-secret-master-key-32-chars!';
    const plaintext = 'sk-test-openai-credential-1234';
    const key = createHash('sha256').update(master, 'utf8').digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const b64 = Buffer.concat([iv, encrypted, tag]).toString('base64');

    expect(decryptVaultSecret(b64, master)).toBe(plaintext);
  });
});

describe('Publishing Adapters Validation', () => {
  it('rejects missing OAuth tokens cleanly with requiresReauth=true', async () => {
    const yt = getPublisherAdapter('youtube_shorts');
    const res = await yt.publish({
      clipId: 'c1',
      clipTitle: 'Clip',
      caption: 'Test',
      hashtags: ['#gaming'],
      videoUrl: 'https://example.com/clip.mp4',
      accountId: 'acc1',
      accessToken: '',
      permissionsGranted: [],
    });
    expect(res.success).toBe(false);
    expect(res.requiresReauth).toBe(true);
  });

  it('rejects TikTok publish if video.publish scope is absent', async () => {
    const tt = getPublisherAdapter('tiktok');
    const res = await tt.publish({
      clipId: 'c1',
      clipTitle: 'Clip',
      caption: 'Test',
      hashtags: ['#gta6'],
      videoUrl: 'https://example.com/clip.mp4',
      accountId: 'acc1',
      accessToken: 'tok_123',
      permissionsGranted: ['user.info.basic'],
    });
    expect(res.success).toBe(false);
    expect(res.requiresReauth).toBe(true);
    expect(res.error).toMatch(/video\.publish/);
  });
});
