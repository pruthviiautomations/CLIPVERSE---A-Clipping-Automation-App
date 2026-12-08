import OpenAI from 'openai';
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { SocialPlatform, type ClipContentMode, type HighlightCandidate, type WordTimestamp } from '@clipverse/shared';

function formatSrtTimestamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtFromWords(
  words: WordTimestamp[],
  clipStart: number,
  clipEnd: number,
  wordsPerCue = 4
): string {
  const scoped = words.filter(w => w.end > clipStart && w.start < clipEnd);
  if (scoped.length === 0) return '';

  const lines: string[] = [];
  let cueIndex = 1;

  for (let i = 0; i < scoped.length; i += wordsPerCue) {
    const chunk = scoped.slice(i, i + wordsPerCue);
    const startRel = Math.max(0, chunk[0].start - clipStart);
    const endRel = Math.max(startRel + 0.3, chunk[chunk.length - 1].end - clipStart);
    const text = chunk.map(c => c.word.trim()).join(' ').toUpperCase();

    lines.push(
      `${cueIndex}`,
      `${formatSrtTimestamp(startRel)} --> ${formatSrtTimestamp(endRel)}`,
      text,
      ''
    );
    cueIndex += 1;
  }

  return lines.join('\n');
}

export async function transcribeAudioWithWhisper(
  audioFilePath: string,
  apiKey: string
): Promise<{ fullText: string; words: WordTimestamp[] }> {
  const client = new OpenAI({ apiKey });
  const response = await client.audio.transcriptions.create({
    file: createReadStream(audioFilePath),
    model: 'whisper-1',
    response_format: 'verbose_json',
    timestamp_granularities: ['word'],
  });

  const rawWords = (response as unknown as {
    words?: Array<{ word: string; start: number; end: number }>;
  }).words ?? [];

  const words: WordTimestamp[] = rawWords.map(w => ({
    word: w.word,
    start: w.start,
    end: w.end,
    confidence: 1.0,
  }));

  return {
    fullText: response.text ?? '',
    words,
  };
}

export async function detectViralHighlights(
  transcript: string,
  words: WordTimestamp[],
  apiKey: string,
  minDurationSec: number,
  maxDurationSec: number,
  options: { contentMode?: ClipContentMode; gameTitle?: string } = {}
): Promise<HighlightCandidate[]> {
  if (!transcript.trim()) return [];

  const client = new OpenAI({ apiKey });
  const timelineContext = words
    .filter((_, idx) => idx % 5 === 0)
    .map(w => `[${Math.round(w.start)}s] ${w.word}`)
    .join(' ');

  const modeGuidance = options.contentMode === 'gaming'
    ? `This is gameplay content${options.gameTitle ? ` from ${options.gameTitle}` : ''}. Prioritize clutch plays, eliminations, wins, fails, reactions, tactics, surprising outcomes, and moments that make sense without long setup. Avoid selecting quiet travel, menus, loading screens, or repetitive grinding.`
    : 'Prioritize self-contained moments with a clear setup, payoff, emotion, insight, or surprise.';

  const completion = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You are an expert short-form video editor. Identify the top 3-5 self-contained viral short-form clip segments from the transcript. ' + modeGuidance + ' Return strict JSON: {"highlights":[{"startTime":number,"endTime":number,"hookScore":number,"viralityScore":number,"headline":string,"summary":string,"suggestedHashtags":string[]}]}. Scores are 1-10. Each duration must be between ' +
          `${minDurationSec} and ${maxDurationSec} seconds.`,
      },
      {
        role: 'user',
        content: `Transcript:\n${transcript}\n\nTimestamps:\n${timelineContext}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) return [];

  const parsed = JSON.parse(raw) as {
    highlights?: Array<{
      startTime: number;
      endTime: number;
      hookScore: number;
      viralityScore: number;
      headline: string;
      summary: string;
      suggestedHashtags?: string[];
    }>;
  };

  return (parsed.highlights ?? [])
    .filter(h => Number.isFinite(h.startTime) && Number.isFinite(h.endTime) && h.endTime - h.startTime >= minDurationSec)
    .map((h, idx) => ({
      id: `hl_${idx + 1}`,
      startTime: Math.max(0, h.startTime),
      endTime: Math.min(h.startTime + maxDurationSec, h.endTime),
      duration: Math.round(h.endTime - h.startTime),
      hookScore: Math.min(10, Math.max(1, Number(h.hookScore || 7))),
      viralityScore: Math.min(10, Math.max(1, Number(h.viralityScore || 7))),
      headline: h.headline || `Clip #${idx + 1}`,
      summary: h.summary || '',
      suggestedHashtags: h.suggestedHashtags ?? ['#gaming', '#shorts'],
      suggestedPlatforms: [SocialPlatform.YOUTUBE_SHORTS, SocialPlatform.TIKTOK, SocialPlatform.INSTAGRAM_REELS],
    }));
}

export async function writeClipSrtFile(
  words: WordTimestamp[],
  clipStart: number,
  clipEnd: number,
  srtOutPath: string
): Promise<boolean> {
  const srt = buildSrtFromWords(words, clipStart, clipEnd);
  if (!srt.trim()) return false;
  await writeFile(srtOutPath, srt, 'utf8');
  return true;
}
