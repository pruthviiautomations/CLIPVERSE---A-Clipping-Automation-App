import type { SupabaseClient } from '@supabase/supabase-js';

export interface DiscoveredEntry {
  videoId: string;
  title: string;
  url: string;
}

export function extractYouTubeChannelId(url: string): string | null {
  const match = url.match(/youtube\.com\/channel\/(UC[\w-]+)/i);
  return match ? match[1] : null;
}

export function parseYouTubeRssEntries(xml: string): DiscoveredEntry[] {
  const entries: DiscoveredEntry[] = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match: RegExpExecArray | null;

  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([^<]+)<\/title>/);
    if (idMatch?.[1]) {
      const videoId = idMatch[1].trim();
      entries.push({
        videoId,
        title: (titleMatch?.[1] ?? 'Untitled Video').trim(),
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
  }
  return entries;
}

export async function runDiscoverySweep(supabase: SupabaseClient): Promise<number> {
  const { data: sources } = await supabase
    .from('video_sources')
    .select('*')
    .eq('is_active', true)
    .eq('auto_discover', true);

  if (!sources || sources.length === 0) return 0;

  let queuedCount = 0;

  for (const src of sources) {
    const freqHours = Number(src.discovery_frequency_hours || 6);
    if (src.last_discovered_at) {
      const elapsedMs = Date.now() - new Date(src.last_discovered_at as string).getTime();
      if (elapsedMs < freqHours * 3600 * 1000) continue;
    }

    if (src.source_type === 'youtube_channel') {
      const channelId = extractYouTubeChannelId(src.url as string);
      if (channelId) {
        try {
          const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
          if (feedRes.ok) {
            const xml = await feedRes.text();
            const entries = parseYouTubeRssEntries(xml).slice(0, 3);

            for (const entry of entries) {
              const { error: insertErr } = await supabase
                .from('discovered_videos')
                .insert({
                  source_id: src.id,
                  owner_id: src.owner_id,
                  external_video_id: entry.videoId,
                  url: entry.url,
                  title: entry.title,
                  category: src.category,
                  permission_verified: true,
                  is_processed: false,
                });

              // Unique constraint conflict means already discovered — skip cleanly
              if (insertErr) continue;

              const idempotencyKey = `discover:${src.owner_id}:${entry.videoId}`;
              const { error: jobErr } = await supabase.from('processing_jobs').insert({
                owner_id: src.owner_id,
                source_id: src.id,
                source_video_url: entry.url,
                source_title: entry.title,
                engine: 'auto',
                status: 'pending',
                progress: 0,
                idempotency_key: idempotencyKey,
              });

              if (!jobErr) queuedCount += 1;
            }
          }
        } catch {
          // Network issue fetching RSS — continue to next source
        }
      }
    }

    await supabase
      .from('video_sources')
      .update({ last_discovered_at: new Date().toISOString() })
      .eq('id', src.id);
  }

  return queuedCount;
}
