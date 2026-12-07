# Changelog

All notable changes to **CLIPVERSE** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Public availability (Creator self-signup)**:
  - New `supabase/migrations/0002_public_access_and_admin_controls.sql`: one-shot `bootstrap_admin` marker, suspension metadata, audited role/status changes, last-admin lockout guard, and `admin_user_usage()` / `admin_platform_totals()` reporting functions.
  - App login screen now has a **Create Account** tab (`AuthContext.signUp`), with email-confirmation handling.
  - `supabase/config.toml`: public signup enabled (`[auth]` + `[auth.email]`).
- **Super Admin controls**:
  - `UserManagementPage` rebuilt as **Users & Usage**: per-user clip count, job count, published count, last sign-in, per-platform breakdown (YouTube Shorts / TikTok / IG Reels / FB Reels) and platform totals. Aggregate counts only — connected handles and tokens are never exposed.
  - Revoke/restore access with an in-app confirmation dialog. Suspension blocks every table and storage object through RLS, and a revoked user sees a dedicated "Access revoked" screen.
  - New Edge Function `admin-user-actions` (`suspend` / `reactivate` / `delete`) also bans the account at the auth level so already-issued tokens stop working; the app degrades gracefully to the DB policy if it is not deployed.
- **Setup Assistant chatbot**: floating in-app assistant (`components/SetupAssistant.tsx`) backed by a curated knowledge base (`lib/assistant/knowledge.ts`). It answers only CLIPVERSE setup/troubleshooting topics and explicitly refuses everything else, including prompt-injection attempts. No API key, no cost, no data leaves the device.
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
- **Public-signup privilege escalation (security)**:
  - The 0001 signup trigger trusted `raw_user_meta_data->>'role'`, which the client controls. With signups open, `POST /auth/v1/signup {"data":{"role":"super_admin"}}` would have created a Super Admin. Roles are now assigned server-side only; privileged roles are applied afterwards by service-role Edge Functions.
  - The "first profile becomes Super Admin" rule re-armed itself whenever `profiles` was emptied (delete every user → next registrant becomes admin). A one-shot `platform_settings.bootstrap_admin` marker now makes it happen exactly once.
  - `notifications` and the `clipverse-media` storage bucket previously ignored `is_active`, so a suspended account could still read them. Both now require an active account.
  - A Super Admin can no longer demote or suspend the last active Super Admin (lockout guard), and every role/status change is written to `audit_logs`.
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
