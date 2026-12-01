import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface VideoProbeInfo {
  durationSeconds: number;
  width: number;
  height: number;
  hasVideo: boolean;
  hasAudio: boolean;
}

export async function checkFfmpegAvailable(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
}

export async function extractAudioForWhisper(videoPath: string, audioOutPath: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-y',
    '-i', videoPath,
    '-vn',
    '-acodec', 'libmp3lame',
    '-ar', '16000',
    '-ac', '1',
    '-b:a', '64k',
    audioOutPath,
  ]);
}

export async function probeVideoMetadata(filePath: string): Promise<VideoProbeInfo> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);

  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };

  const videoStream = parsed.streams?.find(s => s.codec_type === 'video');
  const audioStream = parsed.streams?.find(s => s.codec_type === 'audio');
  const durationSeconds = Math.round(Number(parsed.format?.duration || 0));

  return {
    durationSeconds,
    width: videoStream?.width ?? 0,
    height: videoStream?.height ?? 0,
    hasVideo: Boolean(videoStream),
    hasAudio: Boolean(audioStream),
  };
}

export interface RenderClipOptions {
  inputVideoPath: string;
  outputClipPath: string;
  startTime: number;
  endTime: number;
  aspectRatio: '9:16' | '1:1' | '16:9';
  subtitleSrtPath?: string;
  watermarkText?: string;
}

export async function renderVerticalClip(opts: RenderClipOptions): Promise<void> {
  const duration = Math.max(1, opts.endTime - opts.startTime);
  const filters: string[] = [];

  if (opts.aspectRatio === '9:16') {
    // Center crop landscape or scale-pad cleanly to 1080x1920 vertical format
    filters.push("scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920");
  } else if (opts.aspectRatio === '1:1') {
    filters.push("scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080");
  } else {
    filters.push("scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2");
  }

  if (opts.subtitleSrtPath) {
    const escapedPath = opts.subtitleSrtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
    filters.push(
      `subtitles='${escapedPath}':force_style='FontName=Arial,FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=2,Alignment=2,MarginV=45'`
    );
  }

  if (opts.watermarkText) {
    const safeText = opts.watermarkText.replace(/[:'\\]/g, '');
    filters.push(
      `drawtext=text='${safeText}':fontcolor=white@0.45:fontsize=24:x=w-tw-24:y=24`
    );
  }

  await execFileAsync('ffmpeg', [
    '-y',
    '-ss', String(opts.startTime),
    '-i', opts.inputVideoPath,
    '-t', String(duration),
    '-vf', filters.join(','),
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '22',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    opts.outputClipPath,
  ]);
}

export async function extractThumbnail(clipPath: string, thumbOutPath: string): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-y',
    '-ss', '00:00:01',
    '-i', clipPath,
    '-vframes', '1',
    '-q:v', '2',
    thumbOutPath,
  ]);
}

export async function computeFileSha256(filePath: string): Promise<{ hash: string; sizeBytes: number }> {
  const fileStat = await stat(filePath);
  const hash = createHash('sha256');

  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve());
    stream.on('error', reject);
  });

  return { hash: hash.digest('hex'), sizeBytes: fileStat.size };
}
