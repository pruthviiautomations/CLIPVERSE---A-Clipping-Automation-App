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
- **Framework**: Next.js (App Router, React, TypeScript, Tailwind CSS)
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
- **Blob Storage**: S3-compatible cloud storage (Cloudflare R2, AWS S3, or Supabase Storage) for source videos, audio extracts, rendered clips, and thumbnails.
- **Job Queue**: the `processing_jobs` table itself, claimed with `FOR UPDATE SKIP LOCKED` and retried by the worker with stale-lock recovery — no Redis/BullMQ dependency.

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
- **Least Privilege Access**: Presigned S3 URLs expire after short durations; client never accesses storage buckets with administrative credentials.
- **Worker Isolation**: Video rendering and AI execution run in sandboxed worker environments with strict memory and CPU quotas.
- **Data Retention**: Temporary media files in scratch/temp directories are automatically pruned after rendering is completed.
