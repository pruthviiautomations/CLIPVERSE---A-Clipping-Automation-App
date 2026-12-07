# Changelog

All notable changes to **CLIPVERSE** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Engineering Governance**:
  - Added permanent Section 10 (`SESSION HANDOVER PROTOCOL`) to `AGENTS.md` and created `docs/SESSION_HANDOVER.md`.
  - Added `docs/PHONE_SETUP.md` covering Supabase setup, GitHub Actions APK builds, 24/7 worker deployment, and cost breakdown.
- **Monorepo & Shared Packages**:
  - `pnpm-workspace.yaml`, `package.json`, `turbo.json`, `packages/config`, `packages/shared`.
- **Android-Ready Frontend (`apps/web`)**:
  - Switched `apps/web` to React + Vite + Tailwind CSS + Capacitor 7 (`app.clipverse.android`) for native Android APK builds.
  - Built complete dark-themed 14-page mobile dashboard (Overview, Discover, Sources, Clipping Jobs, Clips Library, Publishing, Social Accounts, Analytics, AI Intelligence, Clipping Engines, Notifications, Connections, Settings, User Management) plus Setup and Login screens.
  - Built AI-assisted API & Database Connection Manager (`ConnectionsPage.tsx`) with masked credential previews, connection tests, and interactive setup guides.
  - Added Capacitor StatusBar, Network offline detection, and Push Notification token registration (`src/lib/capacitor.ts`).
- **Supabase Database, RBAC & Edge Functions (`supabase/`)**:
  - `0001_initial_schema.sql`: Complete schema, first-admin initialization trigger, role escalation prevention, RLS policies, private `clipverse-media` storage bucket, and backend-only `service_credentials` vault table.
  - `supabase/config.toml`: Disabled public signups (invite-only auth).
  - Edge Functions: `invite-user`, `manage-secrets` (AES-256-GCM encrypted vault + live endpoint validation), `oauth-connect`.
- **24/7 Cloud Worker & Adapters (`services/worker`)**:
  - Modular clipping engine adapter contract + `NativeClippingEngine` (FFmpeg 9:16 reframe, audio normalization, Whisper transcription, GPT-4o highlight scoring, SRT burn-in, SHA-256 deduplication) + honest external placeholders (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`).
  - Official social publishing adapters (`YouTubeShortsPublisher`, `TikTokPublisher`, `InstagramReelsPublisher`, `FacebookReelsPublisher`).
  - Autonomous worker loop with atomic job locking, stale lock recovery, retries, YouTube RSS discovery sweep, FCM push dispatcher, `/health` HTTP server, `Dockerfile`, and Vitest unit tests (`src/__tests__/worker.test.ts`).
- **GitHub Actions CI/CD (`.github/workflows/`)**:
  - `ci.yml`, `android-debug.yml`, and `android-release.yml` for cloud TypeScript checks, worker unit tests, and Android Debug/Release APK compilation and GitHub Releases publishing.

### Fixed
- **CI / APK pipeline (first cloud execution)**:
  - `pnpm-lock.yaml` was never committed, so `actions/setup-node` with `cache: 'pnpm'` aborted every workflow with `Dependencies lock file is not found`. Lockfile generated and committed; all workflows now use `pnpm install --frozen-lockfile`.
  - pnpm 12 hard-fails with `ERR_PNPM_IGNORED_BUILDS` for unapproved postinstall scripts. Declared `allowBuilds: esbuild: true` in `pnpm-workspace.yaml` (settings moved out of `package.json`).
  - `.github/workflows/android-debug.yml` was not valid YAML: the heredoc writing `res/values/styles.xml` was un-indented and terminated the `run: |` block, so GitHub registered the workflow with zero jobs and every run failed in 0 s. Theme XML now lives in `apps/web/native/android/res/values/styles.xml` and is copied by the workflow.
  - `android-actions/setup-android@v3` ran `sdkmanager tools`, a package Google no longer serves (`Failed to find package 'tools'`). Migrated to `@v4`; `actions/setup-java@v4` → `@v5`.
  - `apps/web` was missing the `@clipverse/config` devDependency, so `tsc` could not resolve the shared `tsconfig.base.json`.
  - Added `apps/web/src/vite-env.d.ts` so `import.meta.env` is typed (`TS2339` on `VITE_SUPABASE_*`).

### Pending Execution / External Credentials
- Signed **release** APK (pending `ANDROID_KEYSTORE_BASE64` / key alias / passwords secrets).
- Live Supabase deployment & OAuth app approvals (YouTube, TikTok, Meta).

---

## [0.1.0] - 2026-11-24

### Added
- **Repository Architecture & Governance**:
  - `AGENTS.md` containing strict engineering rules, conventional commit guidelines, and AI collaboration policies.
  - `.editorconfig` for consistent formatting across development environments.
  - Comprehensive `.gitignore` covering Node, pnpm, Python, build artifacts, environment files, and video media temp caches.
- **Community Standards & GitHub Workflow**:
  - `CODE_OF_CONDUCT.md` based on Contributor Covenant v2.1.
  - `CONTRIBUTING.md` defining branching rules, commit standards, and pull request procedures.
  - `SECURITY.md` establishing vulnerability disclosure policies and contact guidelines.
  - GitHub issue templates for bug reports and feature requests.
  - GitHub pull request template with engineering checklist.
- **Technical Documentation**:
  - `docs/ARCHITECTURE.md` outlining system architecture, data flow, pipeline stages, and security models.
  - `docs/DEVELOPMENT.md` providing prerequisites, setup steps, directory layout, and development guidelines.
  - `docs/ROADMAP.md` tracking phase breakdown, deliverables, and milestone priorities.
- **Configuration & Environment**:
  - `.env.example` comprehensive template covering databases, auth, cloud storage, Redis queues, AI models, and social APIs.
  - `README.md` full repository documentation and overview.
