# CLIPVERSE — System Architecture

This document describes the high-level architecture, component hierarchy, data flow, and pipeline design of **CLIPVERSE** (AI-Powered Short-Form Content Automation Platform).

---

## 1. System Overview

CLIPVERSE automates the end-to-end pipeline of converting long-form videos (podcasts, webinars, interviews, YouTube videos, streams) into high-performing short-form video clips (YouTube Shorts, Instagram Reels, TikTok, Facebook Reels).

```mermaid
flowchart TD
    subgraph Ingestion["1. Video Ingestion"]
        Upload["Direct File Upload"]
        URL["Video URL (YouTube/Vimeo/Cloud)"]
    end

    subgraph Analysis["2. AI Analysis & Segmentation"]
        AudioExtract["Audio Extraction (FFmpeg)"]
        ASR["Speech-to-Text & Diarization (Whisper / Deepgram)"]
        NLP["Viral Hook & Highlight Detection (LLM)"]
    end

    subgraph Processing["3. Smart Editing & Reframe"]
        FaceDetect["Active Speaker / Face Tracking (MediaPipe/YOLO)"]
        Reframe["Dynamic 9:16 Aspect Cropping"]
        Captions["Dynamic Animated Subtitles (Karaoke-style)"]
        Render["Video Rendering & Encoding (FFmpeg)"]
    end

    subgraph Distribution["4. Distribution & Analytics"]
        Publisher["Multi-Platform Publishing Engine"]
        YouTube["YouTube Shorts"]
        Instagram["Instagram Reels"]
        TikTok["TikTok"]
        Facebook["Facebook Reels"]
        Analytics["Performance Tracking & Analytics Sync"]
    end

    Ingestion --> Analysis
    Analysis --> Processing
    Processing --> Distribution
```

---

## 2. Core Components

### 2.1 Web Dashboard (`apps/web`)
- **Framework**: React 18 + Vite + TypeScript + Tailwind CSS, packaged for Android with Capacitor 7
- **Role**:
  - Unified user dashboard for managing channels, viewing automation jobs, editing generated clips, and monitoring metrics.
  - Interactive video clip previewer and subtitle/crop fine-tuner.
  - Account and social media channel integration manager (OAuth 2.0).

### 2.2 API Service (`apps/api`)
- **Framework**: Node.js / TypeScript.
- **Role**:
  - Hosts the operational HTTP surface; the data API itself is Supabase (PostgREST + Row Level Security), so authorisation is enforced in the database, not in a separate server.
  - Reports service status and shared enums from `@clipverse/shared`.
  - Privileged mutations run as Supabase Edge Functions with the service-role key (`invite-user`, `manage-secrets`, `oauth-connect`, `admin-user-actions`).

### 2.3 Video Processing & AI Worker (`services/worker`)
- **Technologies**: Node.js / Python, FFmpeg, Whisper, LLM orchestration, Computer Vision.
- **Role**:
  - Claims jobs directly from Postgres with an atomic `FOR UPDATE SKIP LOCKED` lock plus a worker-id/stale-lock heartbeat, so the Free plan needs no Redis or paid queue.
  - Handles CPU/GPU heavy operations: audio extraction, transcription, video slicing, face detection, vertical reframing, caption burning, and thumbnail generation.

### 2.4 Data & Storage Layer
- **Relational Database**: PostgreSQL / Supabase for structured relational entities (Users, Channels, VideoUploads, Clips, Jobs, Analytics).
- **Blob Storage**: Supabase Storage only — the private `clipverse-media` bucket holds source videos, audio extracts, rendered clips and thumbnails behind RLS and signed URLs.
- **Job Queue**: the `processing_jobs` table itself, claimed with `FOR UPDATE SKIP LOCKED` and retried by the worker with stale-lock recovery — no Redis/BullMQ dependency.

### 2.5 Accounts, Sessions & Workspace Connection
- **Sign-in methods**: Supabase Auth with Google and GitHub OAuth, anonymous ("guest") sessions, and email + password. Google refuses OAuth inside an embedded WebView, so the Android shell opens the system browser (`@capacitor/browser`) and returns through the `clipverse://auth-callback` deep link; the web build uses the normal full-page PKCE redirect.
- **Profile creation**: the `handle_new_user()` trigger creates the `profiles` row, derives a display name/avatar from OAuth metadata, and assigns `creator` — or the one-shot bootstrap `admin`. A client-supplied role is ignored.
- **Per-account credentials**: after sign-in the app upserts the Supabase project URL + anon key into `user_connections` (primary key `user_id`, owner-only RLS) and mirrors it in device storage. The anon key is publishable; the service key never reaches the client.
- **Session handling**: `AuthContext` refreshes the profile whenever the app returns to the foreground so a revoked account loses access without waiting for a token refresh. Settings → Account exposes the provider, workspace, sign-out and switch-account flows; a guest is warned that signing out is irreversible.
- **Deep-link surface**: `clipverse://auth-callback` is the single custom scheme, added to the generated `AndroidManifest.xml` in CI and listed in the Supabase redirect allow-list.

### 2.6 In-App Update Checker
- **Build identity**: Vite injects `__APP_VERSION__`, the short `__BUILD_COMMIT__`, `__BUILD_NUMBER__` (CI run number) and `__BUILD_TIME__` at compile time.
- **Published build**: the Android workflow rewrites the `debug-latest` GitHub release on every main push, reads the root `package.json` version, publishes `CLIPVERSE-debug-v<version>.apk`, bumps `versionCode` from the run number (so Android installs it as an update), and writes `Commit: <sha>` into the release body. Signed tags publish `CLIPVERSE-release-v<version>.apk`.
- **Check**: `fetchLatestRelease()` reads the public GitHub API (no token, no secrets), finds assets matching `CLIPVERSE-debug-v*.apk`, extracts the version from each filename, and selects the newest valid semver. Falls back to legacy `clipverse-debug.apk` if no versioned assets exist. Compares installed version + commit against the release and reports `available` / `current` / `error`. Checks run shortly after launch, every 6 hours, on foreground, and on demand from Settings.
- **Surfacing**: a dismissible `UpdateBanner` sits at the top of the shell and a Settings → **App updates** card shows the installed version/commit, the auto-check toggle, last-check time and the APK download link.

### 2.7 Auth Email Rate Limit
- **Guard**: Edge Function `supabase/functions/auth-email-guard/index.ts` enforces 10 authentication emails per recipient per rolling 24-hour period for `password_reset`, `email_confirmation`, and `email_confirmation_resend`.
- **Database**: migration `0006_auth_email_rate_limits.sql` creates `public.auth_email_rate_limits` (recipient_hash SHA-256, email_type, rolling 24h window, request_count), enables RLS with deny-all for normal users, and adds an atomic increment/check function restricted to `service_role`.
- **Client**: forgot password and resend confirmation call the guard before Supabase's built-in email functions. On HTTP 429, the client shows "You have reached the daily authentication email limit. Try again tomorrow." Fails open if the Edge Function is unreachable.
- **Limitation**: Supabase's built-in confirmation email is sent internally, so this guard protects CLIPVERSE-initiated requests only. A provider-wide limit requires custom SMTP/Resend (not implemented unless requested).

### 2.8 Global Error Boundary
- **ErrorBoundary component**: catches rendering errors anywhere in the app tree, shows a friendly CLIPVERSE screen with "Try again" / "Return to sign in", app version and build commit, and safe diagnostics only (no secrets or tokens).
- **Safe async startup**: `fetchProfile`, `saveConnectionForAccount`, `NotificationProvider.fetchNotifications`, and `initCapacitorPlugins` all catch errors individually. A missing optional table or failed settings query never crashes the application.
- **No data destruction**: never calls `localStorage.clear()` or deletes the user's Supabase configuration automatically.

### 2.7 CLIPVERSE Native Gameplay & Performance Scoring
- **Content modes**: processing jobs support `general` and `gaming`; gaming prompts prioritize decisive gameplay moments and accept public platform URLs through `yt-dlp` or validated direct video URLs. DRM/private content is not bypassed.
- **Rendering**: the existing worker contract remains the source of truth for transcription, highlight detection, FFmpeg rendering, captions, thumbnails, hashing and storage.
- **Performance score**: migration `0005_gameplay_and_performance_scoring.sql` recalculates a bounded 0–100 score from views (40%), engagement quality (35%) and watch-time retention (25%) whenever analytics snapshots change.
- **Analytics sync**: after publishing, the worker records a baseline snapshot and periodically fetches available metrics from connected platform APIs. Provider failures do not interrupt publishing.

---

## 3. Data Pipeline & Flow

### Step 1: Ingestion
1. User uploads a file via client-side presigned URL or submits a video URL.
2. The API creates a `VideoUpload` record in state `QUEUED` and enqueues an ingestion task.

### Step 2: Audio Extraction & Transcription
1. The worker downloads the raw video or streams the audio track via FFmpeg.
2. Audio is converted to 16kHz mono WAV for optimal speech-to-text accuracy.
3. Transcription engine generates word-level timestamps and speaker diarization.

### Step 3: Highlight Detection & Hook Selection
1. The transcript and word timestamps are analyzed by an LLM prompt pipeline to:
   - Identify high-retention topics, emotional peaks, storytelling arcs, and punchlines.
   - Score segments by viral potential (hook score, narrative cohesion, clarity).
   - Generate engaging titles, suggested hashtags, and social copy descriptions.
2. Segment boundaries `[start_time, end_time]` are defined with buffer padding.

### Step 4: Smart Video Editing & Rendering
1. **Vertical Reframe**: Detects active speaker faces using computer vision and applies a 9:16 crop window with smooth pan tracking.
2. **Subtitles**: Generates ASS/SRT caption tracks with dynamic word-by-word highlights (karaoke style) rendered on top of the video.
3. **Encoding**: Encodes the final output using H.264 / AAC optimized for mobile platforms.

### Step 5: Multi-Platform Publishing
1. User reviews the clip on the dashboard or automatic 24/7 publishing triggers based on configured schedule.
2. OAuth connectors upload and publish clips directly to YouTube Shorts, Instagram Reels, and TikTok.
3. Automated jobs query platform APIs periodically to collect view counts, retention rates, and engagement metrics.

---

## 4. Security & Compliance Architecture

- **OAuth Credential Vault**: Third-party social tokens (YouTube, Meta, TikTok) are encrypted at rest using AES-256 before database storage.
- **Least Privilege Access**: Supabase Storage access is granted through short-lived signed URLs or RLS-checked uploads; the client never holds a service-role credential.
- **Worker Isolation**: Video rendering and AI execution run in sandboxed worker environments with strict memory and CPU quotas.
- **Data Retention**: Temporary media files in scratch/temp directories are automatically pruned after rendering is completed.
