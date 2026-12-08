import { createServer } from 'node:http';
import { hostname } from 'node:os';
import { createClient } from '@supabase/supabase-js';
import { checkFfmpegAvailable } from './pipeline/ffmpeg.js';
import { runDiscoverySweep } from './services/discovery.js';
import {
  processNextPendingJob,
  processNextPublishingJob,
  recoverStaleLockedJobs,
} from './services/processor.js';
import { runRetentionSweep, runDbHousekeeping } from './services/retention.js';
import { syncPublishedAnalytics } from './services/analytics.js';

const PORT = Number(process.env.PORT || 3002);
const WORKER_ID = process.env.WORKER_ID || `worker-${hostname()}-${process.pid}`;
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '';
const FCM_SERVER_KEY = process.env.FCM_SERVER_KEY;

let isShuttingDown = false;
let activeJobs = 0;

function startHealthServer(ffmpegReady: boolean, dbConfigured: boolean) {
  const server = createServer((req, res) => {
    if (req.url === '/health') {
      const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          service: 'clipverse-worker',
          workerId: WORKER_ID,
          status: isShuttingDown ? 'shutting_down' : 'online',
          ffmpegReady,
          dbConfigured,
          activeJobs,
          memoryMb: memMb,
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[CLIPVERSE Worker] Health server listening on port ${PORT}`);
  });
  return server;
}

async function main() {
  const ffmpegReady = await checkFfmpegAvailable();
  const dbConfigured = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
  const server = startHealthServer(ffmpegReady, dbConfigured);

  if (!dbConfigured) {
    console.warn('[CLIPVERSE Worker] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing. Standing by in idle health-only mode.');
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const sendHeartbeat = async () => {
    const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
    await supabase.from('worker_heartbeats').upsert({
      worker_id: WORKER_ID,
      status: isShuttingDown ? 'offline' : 'online',
      active_jobs: activeJobs,
      memory_mb: memMb,
      last_seen_at: new Date().toISOString(),
    });
  };

  await sendHeartbeat();
  const heartbeatTimer = setInterval(() => {
    sendHeartbeat().catch(() => {});
  }, 30_000);

  const discoveryTimer = setInterval(() => {
    if (!isShuttingDown) {
      runDiscoverySweep(supabase).catch(err =>
        console.error('[CLIPVERSE Worker] Discovery sweep error:', err)
      );
    }
  }, 5 * 60_000);

  // Supabase Free: 1 GB file storage, 500 MB database. These two timers replace
  // paid extras (pg_cron, backups, log drains) with plain worker housekeeping.
  await runRetentionSweep(supabase).catch(() => {});
  await runDbHousekeeping(supabase).catch(() => {});
  await syncPublishedAnalytics(supabase, ENCRYPTION_KEY).catch(() => {});

  const retentionTimer = setInterval(() => {
    if (!isShuttingDown) {
      runRetentionSweep(supabase).catch(err =>
        console.error('[CLIPVERSE Worker] Retention sweep error:', err)
      );
    }
  }, 15 * 60_000);

  const housekeepingTimer = setInterval(() => {
    if (!isShuttingDown) {
      runDbHousekeeping(supabase).catch(() => {});
    }
  }, 60 * 60_000);

  const analyticsTimer = setInterval(() => {
    if (!isShuttingDown) {
      syncPublishedAnalytics(supabase, ENCRYPTION_KEY).catch(err =>
        console.error('[CLIPVERSE Worker] analytics sync error:', err)
      );
    }
  }, 60 * 60_000);

  const shutdown = async () => {
    isShuttingDown = true;
    clearInterval(heartbeatTimer);
    clearInterval(discoveryTimer);
    clearInterval(retentionTimer);
    clearInterval(housekeepingTimer);
    clearInterval(analyticsTimer);
    await sendHeartbeat().catch(() => {});
    server.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  console.log(`[CLIPVERSE Worker] ${WORKER_ID} online (ffmpeg=${ffmpegReady}). Entering 24/7 loop.`);

  while (!isShuttingDown) {
    try {
      await recoverStaleLockedJobs(supabase);

      activeJobs = 1;
      const didClip = await processNextPendingJob(supabase, WORKER_ID, ENCRYPTION_KEY, FCM_SERVER_KEY);
      const didPub = await processNextPublishingJob(supabase, ENCRYPTION_KEY, FCM_SERVER_KEY);
      activeJobs = 0;

      if (!didClip && !didPub) {
        await new Promise(r => setTimeout(r, 5000));
      }
    } catch (err) {
      activeJobs = 0;
      console.error('[CLIPVERSE Worker] Loop error:', err);
      await new Promise(r => setTimeout(r, 10_000));
    }
  }
}

main().catch(err => {
  console.error('[CLIPVERSE Worker] Fatal startup error:', err);
  process.exit(1);
});
