# CLIPVERSE — Development Roadmap & Status Matrix

This roadmap tracks the milestones, technical deliverables, and honest verification status of **CLIPVERSE** — the 24/7 AI-Powered Autonomous Clipping & Social Media Publishing Platform.

---

## Status Legend
- **Implemented (Static Validated)**: Code/migrations/workflows written and syntax-checked; awaiting cloud CI execution.
- **Awaiting Credentials / Deployment**: Ready to run once owner provides Supabase / AI / OAuth / Signing secrets.
- **Blocked by External Provider**: External provider API unavailable or unverified (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`).
- **Not Yet Implemented**: Pending future phase.

---

## Phase Overview

| Phase | Milestone | Status |
| --- | --- | --- |
| Phase 0 | Repository Governance, `AGENTS.md` & Session Handover Protocol | Implemented |
| Phase 1 | Monorepo Scaffolding (`pnpm` + `Turborepo` + `packages/shared`) | Implemented |
| Phase 2 | Android-Compatible React + Vite + Capacitor App (14 Screens + Connections Manager) | Implemented (Awaiting Cloud Build) |
| Phase 3 | Supabase PostgreSQL Schema, Auth, Storage & Edge Functions | Implemented (Awaiting Supabase Deployment) |
| Phase 4 | Admin & Creator RBAC + PostgreSQL RLS + Audit Logs | Implemented — public signup, revocation, usage reporting (Phase 11) |
| Phase 5 | Modular Clipping Engine Adapters (`Native`, `OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) | Implemented (External APIs Blocked/Unverified) |
| Phase 6 | 24/7 Cloud Video Processing Worker, Discovery, Retries & `Dockerfile` | Implemented (Awaiting Cloud Worker Host) |
| Phase 7 | Social Publishing Adapters (`YouTube Shorts`, `TikTok`, `Instagram Reels`, `Facebook Reels`) | Implemented (Awaiting OAuth App Approvals) |
| Phase 8 | Analytics Views, Notifications Center & FCM Push Integration | Implemented (Awaiting Live Data & FCM) |
| Phase 9 | GitHub Actions CI, Debug APK & Signed Release APK Workflows | Implemented & Executed on `develop` (Debug APK published) |
| Phase 10 | Live Cloud Testing, Gradle APK Verification & GitHub Release Delivery | In Progress — Debug APK verified; Release APK awaiting signing secrets |
| Phase 11 | Public Launch: self-signup, admin revocation, per-user usage, in-app setup assistant | Implemented (Awaiting Supabase secrets to enable in a live APK) |
| Phase 12 | Lime-on-black redesign + Supabase Free-plan guardrails + admin promotion | Implemented — 0003, retention worker, keep-alive/backup workflows, admin role grant |
| Phase 13 | Google/GitHub/guest accounts, per-account credentials, in-app update checker | Implemented — 0004, OAuth deep link, account panel, `debug-latest` release check |
| Phase 14 | Independent CLIPVERSE gameplay engine and post-publish scoring | Implemented in code — 0005, gaming mode, public URL ingestion, analytics sync; live migration/provider verification pending |
| Phase 15 | Auth hardening: provider errors, email redirects, error boundary, forgot password, resend, rate limits | **Not Yet Implemented** — planned |
| Phase 16 | Multi-device connection sync: QR code transfer + encrypted backup file import/export | **Not Yet Implemented** — planned |

---

## Detailed Deliverable Matrix

### 1. Repository & Governance
- [x] `AGENTS.md` (including Section 10: Session Handover Protocol)
- [x] `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, `.gitignore`
- [x] `LICENSE` (MIT) and `ACCESSIBILITY.md` (contrast data, gaps, verification steps)
- [x] Stack/architecture/env docs reconciled with the implementation (no Next.js/Redis/S3 claims, real `.env` keys)
- [x] `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, `docs/PHONE_SETUP.md`, `docs/SESSION_HANDOVER.md`, `CHANGELOG.md`

### 2. Android Mobile Control Center (`apps/web`)
- [x] Lime-on-black design system: `#C6F63C` accent, near-black surfaces, `Inter Tight` display type, pill controls, glowing cards (`tailwind.config.js`, `index.css`)
- [x] Responsive mobile-first navigation: desktop sidebar + mobile bottom tab bar with an "All sections" sheet (`AppShell.tsx`)
- [x] All 13 primary screens + Setup & Login + AI-Assisted Connections Manager (`ConnectionsPage.tsx`)
- [x] Capacitor 7 config (`capacitor.config.json`) + native StatusBar, Network offline banner, Push Registration (`src/lib/capacitor.ts`)
- [x] Cloud Vite build + Capacitor sync + Gradle APK artifact verification (GitHub Actions, green)
- [x] Native Android overlay source-controlled in `apps/web/native/android/` (dark theme applied at build time)

### 3. Backend & Security (`supabase/`)
- [x] `0001_initial_schema.sql`: 16 tables, first-admin trigger, role-escalation guard, RLS policies, private storage bucket
- [x] `0002_public_access_and_admin_controls.sql`: server-side-only role assignment, one-shot admin bootstrap, revocation + audit trail, `admin_user_usage()` / `admin_platform_totals()`
- [x] `supabase/config.toml`: public signup enabled (flip to `false` for an invite-only deployment)
- [x] Edge Functions: `invite-user`, `manage-secrets` (AES-256-GCM vault + connection tester), `oauth-connect`, `admin-user-actions`
- [ ] Apply migrations & deploy Edge Functions to live Supabase project (awaiting owner Supabase credentials)

### 3b. Public Launch & Admin Controls (Phase 11)
- [x] Creator self-signup with email-confirmation handling (`LoginPage` Create Account tab)
- [x] Admin revoke/restore access (`UserManagementPage` + RLS + optional auth-level ban)
- [x] Per-user usage: clips generated, jobs, published, platform breakdown (no account identities)
- [x] Admin promotion: an active admin can grant/revoke admin for another user from **Users & Usage**, so platform stats can be viewed from a second phone (audited, last-admin guard)
- [x] "Access revoked" screen; profile re-checked when the app returns to the foreground
- [x] In-app Setup Assistant chatbot, restricted to CLIPVERSE setup/troubleshooting (allowlist knowledge base, no LLM, no API key)
- [ ] Live end-to-end test with a real Supabase project and two accounts

### 3d. Accounts & In-App Updates (Phase 13)
- [x] Login/signup offers **Google**, **GitHub**, **guest** and email & password in both modes (`LoginPage.tsx`)
- [x] `AuthContext`: `signInWithProvider`, `continueAsGuest`, `authProvider`, `isGuest`, friendly provider errors (`lib/authErrors.ts`)
- [x] Android OAuth through `@capacitor/browser` + `clipverse://auth-callback` deep link (manifest patched in CI), web through PKCE redirect (`detectSessionInUrl`)
- [x] `supabase/migrations/0004_account_connections.sql`: `user_connections` (owner-only RLS, https/length checks) and OAuth/guest-aware `handle_new_user()`
- [x] Settings → **Account**: provider/role badges, workspace ref, masked anon key, credential sync status, guest warning, **Switch account**, **Sign out** with confirmation
- [x] In-app update checker: baked version/commit/time, public GitHub release fetch, 6-hour auto-check, foreground re-check, dismissible banner, **Settings → App updates** with manual check and APK link
- [x] Android workflow: `versionCode` from run number, release body with commit SHA, deep-link intent filter
- [x] Versioned APK filenames: `CLIPVERSE-debug-v<version>.apk`, `CLIPVERSE-demo-v<version>.apk`, and `CLIPVERSE-release-v<version>.apk` (root `package.json` is the version source; demo APK naming is reserved for a future demo APK workflow)
- [x] Unit tests for release parsing/comparison and error mapping (`pnpm --filter @clipverse/web test`)
- [ ] Live OAuth/guest and update-prompt test on a device against a real Supabase project

### 3e. Gameplay Engine & Scoring (Phase 14)
- [x] Gaming/general job mode with optional game title and gameplay-focused highlight guidance
- [x] Public URL ingestion through `yt-dlp` with direct-video content-type validation and no DRM/auth bypass
- [x] Post-publish analytics baseline and periodic YouTube/TikTok/Meta metric adapters
- [x] `0005_gameplay_and_performance_scoring.sql`: bounded 0–100 performance score recalculated by analytics triggers
- [x] Clips Library displays post-publish performance score
- [ ] Apply migration 0005 to every customer-owned Supabase project
- [ ] Live test with gameplay videos and real social analytics from target platforms

### 3c. Supabase Free-plan Compliance (Phase 12)
- [x] `0003_free_plan_guardrails.sql`: 50 MB/file bucket cap + MIME allowlist, per-user and global storage quotas, `admin_storage_usage()`, retention columns, `housekeeping()`
- [x] Worker retention sweep (15 min) + DB housekeeping (hourly); media deleted, analytics rows kept
- [x] Storage meter and per-user `storage_bytes` in **Users & Usage**
- [x] `.github/workflows/supabase-keepalive.yml` (daily REST ping) and `.github/workflows/supabase-backup.yml` (weekly `pg_dump` artifact)
- [x] `docs/SUPABASE_FREE_PLAN_SETUP.md` and phone-friendly `docs/PHONE_SETUP.md`
- [x] No paid features used anywhere: no PITR, read replicas, pg_cron, pg_net, image transformations, custom domain, log drains or branching
- [ ] Live verification against a real free-plan project (awaiting owner credentials)

### 4. Cloud Video Worker (`services/worker`)
- [x] `NativeClippingEngine`: FFmpeg audio extraction, Whisper transcription, GPT-4o highlight detection, 9:16 crop, loudnorm audio, SRT captions, watermark, thumbnail, SHA-256 deduplication
- [x] External engine adapters (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`): registered with honest `manual_only` / `unverified` guardrails
- [x] Publishers: `YouTubeShortsPublisher`, `TikTokPublisher`, `InstagramReelsPublisher`, `FacebookReelsPublisher`
- [x] 24/7 loop: atomic job locking, stale lock recovery, retry backoff, YouTube RSS discovery, `/health` HTTP endpoint, `Dockerfile`
- [x] Automated unit tests (`services/worker/src/__tests__/worker.test.ts`)
- [x] Execute Vitest suite & TypeScript build in GitHub Actions CI (green: 7/7 tests, `tsc` 5/5 packages, worker build)

### 5. GitHub CI/CD & APK Releases (`.github/workflows/`)
- [x] `ci.yml`, `android-debug.yml`, `android-release.yml`
- [x] Committed `pnpm-lock.yaml` + `allowBuilds: esbuild` so `pnpm install --frozen-lockfile` succeeds in CI
- [x] Fixed invalid YAML in `android-debug.yml` (un-indented heredoc made GitHub register 0 jobs)
- [x] `android-actions/setup-android@v4` + `actions/setup-java@v5` (v3/v4 deprecated or broken upstream)
- [x] Executed workflows on GitHub Actions; debug APK built, uploaded as artifact, and published to the `debug-latest` release
- [ ] Signed **release** APK (requires `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD` secrets)
- [ ] Optional: add ESLint so `pnpm lint` performs real work (currently no lint config exists)
- [x] Live README badges (CI, stars, forks, issues, last commit) read straight from GitHub
- [x] `demo-video.yml`: Playwright records the real Setup Assistant and publishes the MP4 + poster to `demo-latest`
- [x] APK/keep-alive workflows accept `VITE_SUPABASE_*` or legacy `SUPABASE_*` secret names

### 6. Phase 15 — Auth Hardening (Planned)
- [ ] Google/GitHub provider error translation: actionable messages (enable provider, add redirect URLs)
- [ ] Guest sign-in error: explain how to enable Anonymous sign-ins in Supabase
- [ ] Email signup: explicit `emailRedirectTo` (`clipverse://auth-callback` native, `window.location.origin` web)
- [ ] Global React error boundary: friendly fallback, "Try again", "Return to sign in", version/commit display
- [ ] Forgot password flow: email input → `resetPasswordForEmail` → recovery screen → `updateUser({password})` (min 8 chars)
- [ ] Resend confirmation email: 60s cooldown, generic success, "already confirmed" handling
- [ ] Auth email rate limit: Edge Function `auth-email-guard` + migration `0006_auth_email_rate_limits.sql` (10/rolling 24h, SHA-256 hash)
- [ ] Android APK signing fix: stable debug keystore from GitHub Secrets, `versionCode` bump
- [ ] Versioned APK filenames: confirm `CLIPVERSE-debug-v${VERSION}.apk` / `release-v${VERSION}.apk`
- [ ] Update checker rewrite: match `CLIPVERSE-debug-v*.apk`, extract version, pick newest semver, legacy fallback
- [ ] Login UI polish: clear Google/GitHub/guest/email/signup/forgot/resend, actionable errors, no raw JSON
- [ ] Documentation updates: README, PHONE_SETUP, SUPABASE_FREE_PLAN_SETUP, ARCHITECTURE, ROADMAP, CHANGELOG, .env.example

### 7. Phase 16 — Multi-Device Connection Sync (Planned)
- [ ] **QR code transfer**: Export connection config (Supabase URL + anon key) as QR from Settings → Account; scan on new device to auto-fill Setup
- [ ] **Encrypted backup file**: Export `clipverse-config.json` (AES-256-GCM encrypted with user passphrase) containing provider + Supabase credentials; import on new device
- [ ] **Security**: No central registry; credentials never leave user control; local-only encryption; passphrase never stored
- [ ] **UX**: Settings → Account → "Transfer to another device" → shows QR + offers encrypted file download
- [ ] **Compatibility**: Works with Google, GitHub, email, and guest (guest: warn non-recoverable)