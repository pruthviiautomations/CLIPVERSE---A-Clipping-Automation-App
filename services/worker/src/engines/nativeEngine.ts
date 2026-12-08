import { join } from 'node:path';
import type { ClippingEngineAdapter, EngineExecutionInput, GeneratedClipArtifact } from './types.js';
import {
  checkFfmpegAvailable,
  computeFileSha256,
  extractAudioForWhisper,
  extractThumbnail,
  probeVideoMetadata,
  renderVerticalClip,
} from '../pipeline/ffmpeg.js';
import {
  detectViralHighlights,
  transcribeAudioWithWhisper,
  writeClipSrtFile,
} from '../pipeline/ai.js';

export class NativeClippingEngine implements ClippingEngineAdapter {
  readonly id = 'clipverse_native';
  readonly name = 'CLIPVERSE Native Engine (FFmpeg + GPT-4o + Whisper)';
  readonly apiStatus = 'available' as const;
  readonly supportsAutomation = true;

  async healthCheck() {
    const ffmpegOk = await checkFfmpegAvailable();
    if (!ffmpegOk) {
      return { ok: false, reason: 'FFmpeg binary not found in worker PATH.' };
    }
    return { ok: true };
  }

  async generateClips(input: EngineExecutionInput): Promise<GeneratedClipArtifact[]> {
    if (!input.openaiApiKey) {
      throw new Error('OpenAI API key is required for Whisper transcription & highlight detection. Add it in Connections.');
    }

    const sourceInfo = await probeVideoMetadata(input.localVideoPath);
    if (!sourceInfo.hasVideo || sourceInfo.durationSeconds < input.minDurationSec) {
      throw new Error('Source video is invalid, corrupted, or shorter than minimum clip duration.');
    }

    const audioPath = join(input.workDir, `${input.jobId}_audio.mp3`);
    await extractAudioForWhisper(input.localVideoPath, audioPath);

    const { fullText, words } = await transcribeAudioWithWhisper(audioPath, input.openaiApiKey);
    const highlights = await detectViralHighlights(
      fullText,
      words,
      input.openaiApiKey,
      input.minDurationSec,
      input.maxDurationSec,
      { contentMode: input.contentMode, gameTitle: input.gameTitle }
    );

    const artifacts: GeneratedClipArtifact[] = [];

    for (const hl of highlights) {
      const clipOutPath = join(input.workDir, `${input.jobId}_${hl.id}.mp4`);
      const thumbOutPath = join(input.workDir, `${input.jobId}_${hl.id}.jpg`);
      const srtPath = join(input.workDir, `${input.jobId}_${hl.id}.srt`);

      let hasSrt = false;
      if (input.applyCaptions) {
        hasSrt = await writeClipSrtFile(words, hl.startTime, hl.endTime, srtPath);
      }

      await renderVerticalClip({
        inputVideoPath: input.localVideoPath,
        outputClipPath: clipOutPath,
        startTime: hl.startTime,
        endTime: hl.endTime,
        aspectRatio: input.targetAspectRatio,
        subtitleSrtPath: hasSrt ? srtPath : undefined,
        watermarkText: input.watermarkText,
      });

      const renderedProbe = await probeVideoMetadata(clipOutPath);
      if (!renderedProbe.hasVideo || renderedProbe.durationSeconds < 3) {
        // Quality control check: reject corrupted/empty clips
        continue;
      }

      await extractThumbnail(clipOutPath, thumbOutPath);
      const { hash, sizeBytes } = await computeFileSha256(clipOutPath);

      artifacts.push({
        localFilePath: clipOutPath,
        localThumbnailPath: thumbOutPath,
        durationSeconds: renderedProbe.durationSeconds,
        fileSizeBytes: sizeBytes,
        contentHash: hash,
        highlight: hl,
      });
    }

    return artifacts;
  }
}
