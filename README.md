# CLIPVERSE 🎬✨

> **AI-Powered Short-Form Content Automation Platform**  
> *Create Less. Clip Smarter. Grow Everywhere.*

[![CI](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/actions/workflows/ci.yml)
[![Debug APK](https://img.shields.io/badge/APK-download%20debug-C6F63C?labelColor=0A0B05)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/tag/debug-latest)
[![Stars](https://img.shields.io/github/stars/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App?color=C6F63C&labelColor=0A0B05)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/stargazers)
[![Forks](https://img.shields.io/github/forks/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App?color=C6F63C&labelColor=0A0B05)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/forks)
[![Issues](https://img.shields.io/github/issues/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App?color=C6F63C&labelColor=0A0B05)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/issues)
[![Last commit](https://img.shields.io/github/last-commit/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App?color=C6F63C&labelColor=0A0B05)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/commits/main)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?labelColor=0A0B05)](#-technology-stack)
[![Supabase Free](https://img.shields.io/badge/Supabase-Free%20plan-C6F63C?labelColor=0A0B05)](docs/SUPABASE_FREE_PLAN_SETUP.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-C6F63C?labelColor=0A0B05)](LICENSE)

---

## 📖 Overview

**CLIPVERSE** is an intelligent, all-in-one AI-powered content clipping and social media automation platform designed to turn long-form videos (podcasts, interviews, streams, YouTube videos) into engaging, viral-ready short-form content.

With CLIPVERSE, content creators, media teams, and agencies can automatically discover the most engaging moments in videos, generate high-quality vertical clips, add dynamic subtitles, optimize content for 9:16 mobile formats, and publish across multiple social media platforms — all from a single centralized dashboard.

## ⚠️ Important: read before using CLIPVERSE

CLIPVERSE is open-source software provided for self-hosting and personal or
commercial use. It is supplied **as-is**, without a promise that processing,
storage, publishing, analytics, backups, or third-party services will always be
available or error-free. Read [LICENSE](LICENSE) for the complete license terms.

CLIPVERSE does not replace your responsibility for the systems and accounts you
connect to it. You are responsible for:

- Creating and maintaining your own Supabase project, worker/server, storage,
  backups, encryption keys, and recovery plan.
- Protecting your passwords, API keys, OAuth tokens, service-role keys, GitHub
  secrets, and other credentials. Never paste a service-role or private key into
  the app, an issue, a public repository, or a public post.
- Checking that your source videos, music, images, captions, voices, and clips
  are yours or properly licensed. Do not download, transform, or publish content
  that you do not have permission to use.
- Following the terms, copyright rules, privacy laws, advertising rules, age
  restrictions, and API policies of every platform you connect, including
  YouTube, TikTok, Instagram, Facebook, Twitch, Supabase, GitHub, and any AI
  provider.
- Reviewing every generated clip, caption, score, scheduled post, and public
  URL before publishing. AI results and platform analytics can be inaccurate.
- Monitoring quotas, billing, retention settings, third-party API changes, and
  account permissions. A free plan can pause, reach limits, or delete expired
  media according to its configured retention rules.
- Making independent backups before migration, deletion, account changes, or
  changing encryption keys. CLIPVERSE cannot recover data that your provider,
  account, storage bucket, or backup does not retain.

Do not use CLIPVERSE for emergency services, safety-critical decisions,
regulated records, or sensitive personal data unless you have independently
reviewed and secured the complete deployment. Public video URLs must be
accessible without bypassing DRM, authentication, paywalls, or platform access
controls.

To the maximum extent permitted by applicable law, the CLIPVERSE project,
contributors, maintainers, and associated individuals are not responsible for
data loss, corrupted files, leaked credentials, account suspension, copyright
claims, privacy incidents, missed or incorrect posts, inaccurate analytics,
third-party outages, AI errors, platform policy violations, or costs caused by
your use, configuration, hosting, or connected services. You use and operate
the software at your own risk. This notice does not remove rights or remedies
that cannot legally be excluded in your jurisdiction.

## 💬 Suggestions, questions, and complaints

For suggestions, setup questions, bug reports, security concerns, or complaints
about the app or repository, contact:

**Email:** `support.clipverse@gmail.com`

---

## 🔑 Connect Supabase — login setup & API key

The app uses **Supabase Auth** as its account backend. Until a project is
connected, the app opens on **Setup**; after that you get the normal
**Sign in / Create account** screen.

1. **Create a free project** at [supabase.com](https://supabase.com/dashboard), then run `0001` → `0002` → `0003` → `0004` → `0005` from `supabase/migrations/` in the SQL Editor ([full guide](docs/SUPABASE_FREE_PLAN_SETUP.md)).
2. **Copy two values** — Supabase → **Project Settings → API**:
   - **Project URL** — `https://<ref>.supabase.co`
   - **anon / publishable key** — the long public key. *Never* the `service_role` / secret key.
3. **Paste both** into the app's Setup screen and tap **Connect & Continue** — the pair is cached on the device and attached to the signed-in account (`user_connections`, owner-only RLS) — or add them as GitHub secrets so the APK ships configured.
4. **Pick an account** — **Google**, **GitHub**, **guest**, or email & password. The first account becomes the admin; everyone after that is a creator and can sign up freely. Google, GitHub and guest need to be switched on once in **Authentication → Providers** and **URL Configuration** ([step-by-step](docs/SUPABASE_FREE_PLAN_SETUP.md#4-enable-google-github-and-guest-sign-in)).

[![Setup assistant walkthrough — finding the Supabase URL and anon key](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/setup-assistant-demo.gif)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/clipverse-setup-assistant.mp4)

*Real recording of the built app: open **Setup help**, ask “where do i find my supabase anon key”, follow the steps, copy the value. [Watch the MP4](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/clipverse-setup-assistant.mp4).*

---

## ⚡ Key Features

- **🤖 AI Video Clipping**: Automatically detects high-retention segments, emotional peaks, and viral hooks from long-form audio/video transcripts.
- **🎮 Gaming Clipping**: Gaming mode accepts public video URLs from supported platforms or direct video files, prioritizing clutch plays, wins, eliminations, fails, reactions and decisive moments.
- **📐 Smart Reframe & Editing**: Dynamically reframes landscape video to 9:16 vertical format with active speaker detection and facial tracking.
- **💬 Dynamic Captions**: Generates animated, karaoke-style subtitles with high-contrast styling optimized for social retention.
- **🚀 Multi-Platform Publishing**: Automatically publishes directly to YouTube Shorts, Instagram Reels, TikTok, and Facebook Reels.
- **⏰ 24/7 Automation**: Set up continuous clipping, editing, and publishing schedules with minimal manual intervention.
- **📊 Performance Analytics**: Aggregates view counts, watch time, and engagement metrics across channels to highlight top-performing clips.
- **🏆 Post-Publish Scoring**: Published clips receive a 0–100 performance score from views, likes, comments, shares and watch-time metrics as platform snapshots sync.
- **👥 Multi-Channel Management**: Manage multiple creator brands, client channels, and social accounts in one workspace.
- **🎛️ Unified Studio Dashboard**: Review, fine-tune, edit captions, and monitor background processing jobs in real time.
- **🔐 Three ways in**: Google, GitHub, or a guest session, alongside email & password. The Setup Assistant and Cloud Setup Assistant cover the provider configuration; every account stores its own workspace credentials and can switch account or sign out from **Settings → Account**.
- **🔑 Forgot password**: Reset your password from the app — enter your email, receive a reset link, and set a new password (min 8 chars). The app never reveals whether an email exists.
- **📧 Resend confirmation**: After signup, request a new confirmation email with a 60-second cooldown and daily rate-limit guard.
- **📉 Auth email rate limit**: Max 10 authentication emails per recipient per rolling 24-hour period (password reset, confirmation, resend). Uses SHA-256 hashed emails — raw addresses are never stored.
- **🛡️ Error boundary**: A global React error boundary catches crashes, shows a friendly CLIPVERSE screen with version/build info, "Try again" and "Return to sign in" options — no secrets or raw errors exposed.
- **⬆️ Built-in updates**: The app checks the published GitHub release after launch and every 6 hours, shows a dismissible banner when a newer build exists, and lets you check manually from **Settings → App updates** with the installed version, commit and APK download link. APKs use versioned filenames (`CLIPVERSE-debug-v<version>.apk`) and install over previous versions without uninstalling.
- **🌍 Open to everyone**: Public self-signup — no invite needed; any admin can promote another account so platform stats and processing state can be checked from a second phone. Admin rights are least-privilege, audited, and cannot be self-granted.
- **🪫 Free-plan first**: Runs entirely on the Supabase Free plan — 50 MB/file caps, per-user and global storage quotas, media retention, keep-alive and free `pg_dump` backups. No paid add-on is required.

---

## 🏗️ System Architecture

CLIPVERSE is structured into modular components:

```mermaid
flowchart LR
    A["Long-Form Video Input"] --> B["AI Ingestion & Transcription"]
    B --> C["Highlight Detection & Scoring"]
    C --> D["Smart 9:16 Reframe & Dynamic Captions"]
    D --> E["Queue & Render Engine"]
    E --> F["Multi-Platform Publishing"]
    F --> G["YouTube Shorts / IG Reels / TikTok"]
```

For full architectural diagrams, component interactions, and data flow pipelines, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## 🛠️ Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend Dashboard** | React 18 + Vite, TypeScript, Tailwind CSS, Lucide icons, Recharts |
| **Mobile Shell** | Capacitor 7 (Android APK), safe-area layout, bottom tab bar |
| **Backend & Data** | Supabase (Postgres, Auth, Storage, Row Level Security, Edge Functions) |
| **Worker** | Node.js / TypeScript service with atomic Postgres job locking — no Redis on the Free plan |
| **Video Engine** | FFmpeg (9:16 reframe, SRT burn-in, audio normalisation) + Whisper transcription + GPT-4o highlight scoring |
| **Publishing** | YouTube Shorts, TikTok, Instagram Reels, Facebook Reels adapters |
| **Storage** | Supabase Storage (50 MB/file cap, per-user and global quotas) |
| **Package Manager** | `pnpm` |

---

## 📂 Repository Layout

```text
CLIPVERSE/
├── .github/                  # GitHub Issue & PR templates, CI workflows
├── docs/                     # Comprehensive project documentation
│   ├── ARCHITECTURE.md       # Architectural specifications & data flows
│   ├── DEVELOPMENT.md        # Local environment & contributor guide
│   ├── PHONE_SETUP.md        # Phone-only setup walkthrough
│   ├── ROADMAP.md            # Milestones and project delivery phases
│   ├── SESSION_HANDOVER.md   # Current state & next steps
│   └── SUPABASE_FREE_PLAN_SETUP.md  # Free-plan quotas and deployment
├── apps/                     # Application packages (web dashboard, API)
├── services/                 # Background processing microservices (worker)
├── packages/                 # Shared libraries, schemas, and configurations
├── .editorconfig             # Standard code formatting across editors
├── .env.example              # Environment variables template
├── .gitignore                # Git ignore configuration
├── ACCESSIBILITY.md          # Accessibility status, contrast data and gaps
├── AGENTS.md                 # Mandatory engineering rules & agent guidelines
├── CHANGELOG.md              # Project change history
├── CODE_OF_CONDUCT.md        # Community conduct standards
├── CONTRIBUTING.md            # Contribution guidelines & Git commit rules
├── LICENSE                   # MIT license
├── README.md                 # Project documentation overview
└── SECURITY.md               # Security policy & vulnerability reporting
```

---

## 🔥 Getting Started

### Prerequisites
- Node.js (v20+ LTS recommended)
- `pnpm` (v9+)
- FFmpeg (v5+)
- Git

### Quick Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App.git
   cd CLIPVERSE---A-Clipping-Automation-App
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   # Fill in VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (worker keys are optional locally)
   ```

3. **Install dependencies**:
   ```bash
   pnpm install
   ```

4. **Set up Supabase** (free plan, phone-friendly):
   Follow [docs/SUPABASE_FREE_PLAN_SETUP.md](docs/SUPABASE_FREE_PLAN_SETUP.md) — create the project, run migrations `0001` → `0005`, enable the sign-in providers, deploy the Edge Functions, then paste `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into `.env` (or GitHub secrets for the APK). [docs/PHONE_SETUP.md](docs/PHONE_SETUP.md) covers the same steps from a phone.

   > 📺 **Watch instead:** [setup assistant walkthrough (23 s)](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/clipverse-setup-assistant.mp4) — finding the Supabase URL and anon key from inside the app, recorded from the real build. Poster frame: [14 s](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/frame-14s.png).

5. **Detailed setup instructions**:  
   Consult [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for full setup instructions, local development commands, and debugging guidelines.

---

## 📜 Engineering Standards & Git Rules

All contributors and AI agents must comply with the engineering policies documented in [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md):

- **Conventional Commits**: Every commit message must follow the Conventional Commits specification (`feat:`, `fix:`, `docs:`, `chore:`, etc.).
- **Atomic Commits**: Commit working, logical milestones. Never accumulate large piles of uncommitted code.
- **Zero Secrets**: Never commit `.env` files, API keys, or private certificates.
- **Quality Checks**: Verify code compilation, linting, and tests before committing.

---

## 🗺️ Roadmap & Phases

Track ongoing progress and upcoming milestones in [docs/ROADMAP.md](docs/ROADMAP.md).

- **Phase 0–1**: Governance, monorepo scaffolding, shared packages *(Done)*
- **Phase 2–3**: Android-ready React app + Supabase schema, auth, storage, Edge Functions *(Implemented)*
- **Phase 4**: Admin/Creator RBAC, RLS, audit logs, public signup *(Implemented)*
- **Phase 5–8**: Clipping engines, 24/7 worker, multi-platform publishing, analytics *(Implemented; external providers pending approval)*
- **Phase 9–10**: CI, debug APK published; signed release APK *(awaiting signing secrets)*
- **Phase 11**: Public launch — self-signup, revocation, per-user usage, setup assistant *(Implemented)*
- **Phase 12**: Lime-on-black redesign, Supabase Free-plan guardrails, admin promotion *(Implemented)*

---

## 🔒 Security

For security vulnerability reporting and security policies, please refer to [SECURITY.md](SECURITY.md).

---

## 📄 License

Released under the [MIT License](LICENSE) © 2026 pruthviiautomations — free to use,
modify, and distribute, provided the copyright notice is retained.

---

## ♿ Accessibility

The app targets WCAG 2.2 AA: keyboard access, visible focus, labelled icon
controls, reduced-motion support and measured contrast. Known gaps and how to
verify them are documented in [ACCESSIBILITY.md](ACCESSIBILITY.md).
