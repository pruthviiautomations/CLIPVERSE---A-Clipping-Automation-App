# Changelog

All notable changes to **CLIPVERSE** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **Auth error handling**: provider-not-enabled, unsupported-provider, OAuth callback failed,
  invalid redirect URI, and auth-email rate-limit errors now map to actionable guidance
  instead of raw Supabase text (`lib/authErrors.ts`, `lib/oauth.ts`).
- **Email signup redirect**: `signUp()` passes explicit `emailRedirectTo`
  (`clipverse://auth-callback` on Android, `window.location.origin` on web) so confirmation
  links never fall back to `localhost:3000`.
- **Global error boundary**: catches rendering errors, shows a friendly CLIPVERSE screen
  with "Try again" / "Return to sign in", app version and build commit, and safe diagnostics
  only (no secrets or tokens). Async startup calls (`fetchProfile`,
  `saveConnectionForAccount`, `NotificationProvider`, `initCapacitorPlugins`) catch errors
  safely so a missing optional table never crashes the app.
- **Forgot password flow**: email input with format validation, `resetPasswordForEmail()` with
  native/web redirect URL, generic "If an account exists…" response, recovery screen with
  new-password + confirm (min 8 chars), `updateUser({password})`, expired/invalid/already-used
  link handling.
- **Resend confirmation email**: button with 60s client-side cooldown, disabled while sending,
  generic success, "already confirmed" guidance, and rate-limit guard.
- **Auth email rate limit**: Edge Function `supabase/functions/auth-email-guard/index.ts` plus
  migration `0006_auth_email_rate_limits.sql` — 10 requests per recipient per rolling 24-hour
  period for `password_reset`, `email_confirmation`, `email_confirmation_resend`. SHA-256 hash
  of the email (never raw), atomic DB increment, RLS deny-all for normal users.
- **Setup Assistant knowledge**: new topics for enabling Google, enabling GitHub, enabling
  anonymous (guest) sign-in, configuring redirect URLs (`clipverse://auth-callback`,
  `localhost:3000`, production domain), and authentication email daily limit.
- **Versioned Android artifacts**: debug and signed release APKs now use
  `CLIPVERSE-<type>-v<root-package-version>.apk`; the app update checker follows the
  versioned debug asset.
- **Contact placeholder**: README includes a clearly marked support email placeholder for suggestions, questions, bug reports, security concerns, and complaints.
- **Responsible-use documentation**: README now clearly explains user data ownership, credential protection, backups, copyright/platform compliance, AI review requirements, and the software-as-is limitation of liability.
- **Gameplay clipping and post-publish scoring**:
  - Discover now offers Gaming Highlights and General Clips modes, with an optional game title.
  - Public video URLs are routed through `yt-dlp` where supported; direct URLs are accepted only when they return a video MIME type. DRM and private-content bypassing is not attempted.
  - Gaming highlight detection emphasizes clutch plays, wins, eliminations, reactions, fails and decisive moments.
  - Migration `0005_gameplay_and_performance_scoring.sql` adds job content mode, game title, analytics-triggered 0–100 performance scores and score timestamps.
  - The worker records a publish baseline and periodically syncs available YouTube, TikTok and Meta metrics; the Clips Library displays the resulting score.
- **Three sign-in options**:
  - Login and Create Account now offer **Google**, **GitHub** and **guest** (Supabase anonymous) buttons alongside email & password.
  - Android OAuth opens the system browser (`@capacitor/browser`) and returns through the `clipverse://auth-callback` deep link, because Google blocks OAuth in embedded WebViews. The web build uses a PKCE redirect.
  - `AuthContext` exposes `authProvider`/`isGuest`, and provider, guest and redirect failures map to actionable guidance instead of raw Supabase text (`lib/authErrors.ts`).
- **Per-account workspace credentials**:
  - New `supabase/migrations/0004_account_connections.sql`: `user_connections` stores the project URL + publishable anon key per account, owner-only through RLS, with https/length checks; `handle_new_user()` now derives names and avatars from OAuth metadata and gives guests a readable fallback.
  - The app mirrors the connection on the device and reports whether it reached the account (`AccountPanel`).
- **Settings → Account**: provider/role badges, avatar, workspace ref, masked anon key, credential sync status, a guest-data warning, **Switch account**, and **Sign out** with a confirmation dialog.
- **In-app update checker**:
  - Build metadata (`__APP_VERSION__`, `__BUILD_COMMIT__`, `__BUILD_NUMBER__`, `__BUILD_TIME__`) is injected by Vite.
  - Checks the public `debug-latest` GitHub release shortly after launch, every 6 hours, on foreground, and from **Settings → App updates**; compares commit prefixes with an asset-timestamp fallback.
  - A dismissible banner appears only when a newer build exists; the Settings card shows the installed version/commit, auto-check toggle, last-check time and APK download link.
  - The Android workflow now bumps `versionCode` from the run number (so Android installs the APK as an update) and writes `Commit: <sha>` into the release body.
- **Tests**: first `apps/web` Vitest suite (19 tests) covering release parsing/comparison, relative time and auth-error mapping; `pnpm --filter @clipverse/web test` is wired into the workspace.
- **Docs**: README login/update features, `docs/SUPABASE_FREE_PLAN_SETUP.md` section 4 (Google/GitHub/guest + redirect URLs), `docs/PHONE_SETUP.md`, `docs/ARCHITECTURE.md` (§2.5/§2.6) and `ACCESSIBILITY.md`.

### Changed
- `supabase/config.toml`: anonymous sign-ins enabled; Google/GitHub provider stubs documented.
- `detectSessionInUrl` is now `true` with `flowType: 'pkce'` so OAuth returns complete a session; device storage still overrides build-time Supabase config.
- `docs/ARCHITECTURE.md` no longer claims Next.js or S3; it records React + Vite + Capacitor and Supabase Storage only.
- **Public availability (Creator self-signup)**:
  - New `supabase/migrations/0002_public_access_and_admin_controls.sql`: one-shot `bootstrap_admin` marker, suspension metadata, audited role/status changes, last-admin lockout guard, and `admin_user_usage()` / `admin_platform_totals()` reporting functions.
  - App login screen now has a **Create Account** tab (`AuthContext.signUp`), with email-confirmation handling.
  - `supabase/config.toml`: public signup enabled (`[auth]` + `[auth.email]`).
- **Admin controls**:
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

- **Lime-on-black design system**:
  - `apps/web/tailwind.config.js`, `apps/web/index.html` and `apps/web/src/index.css` rebuilt around a single lime accent (`#C6F63C`) on near-black surfaces, `Inter Tight` display typography with tight tracking, pill-shaped controls and glowing rounded cards.
  - New `components/brand/Logo.tsx` wordmark (`CLIP ▸ VERSE`) used by the shell and the login screen.
  - `AppShell` now has a desktop sidebar plus a mobile bottom tab bar (Overview, Discover, Jobs, Clips, More) and an "All sections" sheet; legacy `brand-purple*` tokens were remapped to lime so no screen can fall back to violet.
  - `LoginPage`, `OverviewPage` and the shared `ui` primitives (`StatCard`, `PageHeader`, `Badge`, `EmptyState`, `Section`) rewritten to the new language.
- **Admin promotion**:
  - Any active admin can promote a Creator to admin (and demote them again) from **Users & Usage** with the shield action. Promotion is a plain `profiles` update guarded by RLS + the existing `prevent_role_escalation()` trigger, so it is audited and cannot be used for self-escalation by a Creator.
  - A promoted admin can sign in on a second phone and see the same platform stats and processing state. The last active admin still cannot be removed.
- **Supabase Free-plan guardrails** (`supabase/migrations/0003_free_plan_guardrails.sql`):
  - 50 MB per-file storage cap and MIME allowlist on `clipverse-media`; per-user and global storage-budget trigger with human-readable errors; `admin_storage_usage()` reporting.
  - Retention columns (`storage_path`, `thumbnail_storage_path`, `media_purged_at`) and a `housekeeping()` function for old notifications and stale rows.
  - Worker sweep (`services/worker/src/services/retention.ts`): media objects older than the retention window are deleted and stamped, while clip rows and publishing history are kept so analytics stay correct. Runs every 15 minutes alongside an hourly DB housekeeping pass.
  - `admin_user_usage()` now reports `storage_bytes`.
- **Free-plan operations**:
  - `.github/workflows/supabase-keepalive.yml` pings the project daily so it does not pause after 7 idle days.
  - `.github/workflows/supabase-backup.yml` runs a weekly `pg_dump` and stores it as a 90-day artifact (replaces the paid backup add-on).
  - `docs/SUPABASE_FREE_PLAN_SETUP.md`: quotas, ordered migration steps, key placement, Edge Function deploys, `ENCRYPTION_KEY`, SMTP options, keep-alive, backups, verification SQL and troubleshooting.

- **Repository presentation & walkthrough media**:
  - README now carries live shields.io badges for CI status, stars, forks, open issues and last commit, so the public page reflects GitHub itself instead of a hand-written snapshot.
  - New `.github/workflows/demo-video.yml` records the real Setup Assistant UI with Playwright (phone viewport, tutorial captions), converts it to MP4 with FFmpeg, and publishes it to the `demo-latest` release with a poster frame. `scripts/demo/record-setup-assistant.cjs` is the recorder.
  - The APK, keep-alive and backup workflows accept either `VITE_SUPABASE_*` or the older `SUPABASE_*` secret names, so one configured pair is enough.
  - The workflow also builds an inline GIF (`setup-assistant-demo.gif`, ~2 MB) and fails the run if the encoded GIF cannot be decoded or samples as a blank frame, so the README preview can never silently break.

- **License & accessibility**:
  - `LICENSE` (MIT) and `license: MIT` in every workspace `package.json`; README now states the license instead of "pending".
  - `ACCESSIBILITY.md`: measured contrast table for every text token, implemented features, known gaps (focus trap, 32 px icon targets, colour-only charts, no axe CI) and a verification checklist.
  - Contrast fixes: `text.muted` moved to `#82828B` (4.68–5.23:1, AA), placeholders and small helper text no longer use the 2.3:1 disabled colour.
  - `prefers-reduced-motion` support, a **Skip to content** link, labelled `<nav>` landmarks, `Escape`/`aria-modal` on the assistant dialog, and `user-scalable=no` removed so browser zoom works.

### Changed
- Documentation accuracy: the README tech-stack table now matches the implementation (React 18 + Vite + Capacitor, Supabase, Postgres job locking, FFmpeg/Whisper/GPT-4o), and the "Open to everyone" feature no longer claims email confirmation is required.
- `docs/ARCHITECTURE.md` and `docs/DEVELOPMENT.md` no longer describe Redis/BullMQ, Next.js or S3 as the active stack; jobs are claimed from Postgres with `FOR UPDATE SKIP LOCKED`.
- `.env.example` reduced to the variables the code actually reads (`VITE_SUPABASE_*`, worker `SUPABASE_*`, `ENCRYPTION_KEY`, `OPENAI_API_KEY`, `SUPABASE_DB_URL`); OAuth client secrets live in the encrypted vault, not `.env`.
- Role vocabulary unified on `admin` everywhere (database check constraint, helper `public.is_admin()`, Edge Functions, RLS policies and UI). Nothing above a normal admin is described in this public repository.
- `UserManagementPage` copy no longer frames platform ownership as a single privileged account; it explains that admins can be promoted from any phone.
- Chatbot knowledge base extended and re-worded: free-plan limits, storage-full, email confirmation, and "how do I add another admin?".

### Fixed
- **Public-signup privilege escalation (security)**:
  - The 0001 signup trigger trusted `raw_user_meta_data->>'role'`, which the client controls. With signups open, `POST /auth/v1/signup {"data":{"role":"admin"}}` would have created an Admin. Roles are now assigned server-side only; privileged roles are applied afterwards by service-role Edge Functions.
  - The "first profile becomes Admin" rule re-armed itself whenever `profiles` was emptied (delete every user → next registrant becomes admin). A one-shot `platform_settings.bootstrap_admin` marker now makes it happen exactly once.
  - `notifications` and the `clipverse-media` storage bucket previously ignored `is_active`, so a suspended account could still read them. Both now require an active account.
  - An Admin can no longer demote or suspend the last active Admin (lockout guard), and every role/status change is written to `audit_logs`.
- **CI / APK pipeline (first cloud execution)**:
  - `pnpm-lock.yaml` was never committed, so `actions/setup-node` with `cache: 'pnpm'` aborted every workflow with `Dependencies lock file is not found`. Lockfile generated and committed; all workflows now use `pnpm install --frozen-lockfile`.
  - pnpm 12 hard-fails with `ERR_PNPM_IGNORED_BUILDS` for unapproved postinstall scripts. Declared `allowBuilds: esbuild: true` in `pnpm-workspace.yaml` (settings moved out of `package.json`).
  - `.github/workflows/android-debug.yml` was not valid YAML: the heredoc writing `res/values/styles.xml` was un-indented and terminated the `run: |` block, so GitHub registered the workflow with zero jobs and every run failed in 0 s. Theme XML now lives in `apps/web/native/android/res/values/styles.xml` and is copied by the workflow.
  - `android-actions/setup-android@v3` ran `sdkmanager tools`, a package Google no longer serves (`Failed to find package 'tools'`). Migrated to `@v4`; `actions/setup-java@v4` → `@v5`.
  - `apps/web` was missing the `@clipverse/config` devDependency, so `tsc` could not resolve the shared `tsconfig.base.json`.
  - Added `apps/web/src/vite-env.d.ts` so `import.meta.env` is typed (`TS2339` on `VITE_SUPABASE_*`).
- **Android debug APK signing**: `android-debug.yml` now decodes a stable debug keystore from
  `ANDROID_DEBUG_KEYSTORE_BASE64` (GitHub secret) into runner temp, builds with that keystore,
  and deletes the temp file after the build. This means debug APKs can be installed over
  previous versions without uninstalling. Release signing remains separate via
  `ANDROID_KEYSTORE_BASE64` etc. APK updates still require Android user confirmation.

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
