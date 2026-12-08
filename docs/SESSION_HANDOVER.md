# CLIPVERSE — Session Handover Log

> Maintained per **Section 10 (Session Handover Protocol)** of `AGENTS.md`.
> Every AI coding agent and human developer must read this file at the start of a new session and update it at the end of every session.

---

## Last Updated
- **Date**: 2026-12-08
- **Active Branch**: `develop` (Phase 14 changes verified locally; commit pending)
- **Default Branch**: `main` remains the last released stable tree; Phase 14 is currently on local `develop` and is not yet released to `main`.
- **Releases**: `debug-latest` → `CLIPVERSE-debug-v<package-version>.apk`; signed releases → `CLIPVERSE-release-v<package-version>.apk`; demo assets remain `clipverse-setup-assistant.mp4`, `setup-assistant-demo.gif`, and `frame-14s.png`.

## Last Completed Milestone
- **Phase 12 — Lime design system, Supabase Free-plan guardrails, admin promotion**
  - Whole app re-skinned to the lime-on-black design.
  - Only Free-plan Supabase features are used, and the limits are enforced in the product.
  - There is no owner-only tier: the elevated role is simply **admin**, and any admin can promote another user so stats can be watched from a second phone.

- **Phase 13 — Google/GitHub/guest accounts, per-account credentials, in-app updates**
  - Verified locally on 2026-12-08; live Supabase OAuth/guest and device update-prompt testing remains pending.

- **Phase 14 — CLIPVERSE-native gameplay clipping and post-publish scoring**
  - Added gaming/general processing modes, optional game titles, public URL ingestion through yt-dlp/direct-video validation, platform analytics sync, and the 0–100 performance score migration.
  - Verified locally on 2026-12-08; migration 0005 and live social-provider analytics still require customer-owned Supabase/device testing.

## Phase 14 Changes

- `supabase/migrations/0005_gameplay_and_performance_scoring.sql`: gaming fields and trigger-based score calculation.
- `services/worker/src/pipeline/ai.ts`, `engines/nativeEngine.ts`, `services/worker/src/services/processor.ts`: gameplay-aware detection and public URL ingestion.
- `services/worker/src/services/analytics.ts`, `publishers/{youtube,tiktok,meta}.ts`, `services/worker/src/index.ts`: best-effort post-publish analytics snapshots and hourly sync.
- `apps/web/src/pages/DiscoverPage.tsx`: gaming/general mode selector and optional game title.
- `apps/web/src/pages/ClipsLibraryPage.tsx`, `apps/web/src/lib/supabase.ts`: performance score display and types.
- README, architecture, roadmap, changelog and setup docs updated for migration 0005.

## What Phase 12 Added

### 1. Design system
- `apps/web/tailwind.config.js`, `apps/web/index.html`, `apps/web/src/index.css`: lime accent `#C6F63C` on near-black, `Inter Tight` display type (`-0.03em` tracking), pill inputs/buttons/chips, `rounded-card`, glow shadows.
- `apps/web/src/components/brand/Logo.tsx`: `CLIP ▸ VERSE` wordmark.
- `AppShell.tsx`: desktop sidebar + mobile header + 5-slot bottom tab bar (Overview, Discover, Jobs, Clips, More) + "All sections" sheet.
- `ui/index.tsx`: `StatCard` (`hint`, `accent`), display `PageHeader`, pill `Badge`, dashed `EmptyState`, uppercase `Section`.
- `LoginPage.tsx` and `OverviewPage.tsx` rewritten in the new language.
- Legacy `brand-purple*` tokens were renamed to `brand-accent*`; hardcoded chart hexes moved to the new palette, so nothing can fall back to violet.

### 2. Supabase Free plan only
- `supabase/migrations/0003_free_plan_guardrails.sql`:
  - `clipverse-media` bucket: 50 MB per-file cap + MIME allowlist.
  - `set_storage_quota`-style trigger enforcing per-user and global storage budgets with human-readable errors.
  - `admin_storage_usage()` and `admin_user_usage()` (now with `storage_bytes`).
  - Clip retention columns: `storage_path`, `thumbnail_storage_path`, `media_purged_at`.
  - `housekeeping()` for stale notifications/rows.
- `services/worker/src/services/retention.ts`: media objects past retention are deleted and stamped, clip rows + publishing history are kept so analytics stay honest. Wired into `index.ts` (initial sweep, 15-minute retention, hourly housekeeping); `processor.ts` persists storage paths.
- `.github/workflows/supabase-keepalive.yml`: daily REST ping (skips cleanly when secrets are absent).
- `.github/workflows/supabase-backup.yml`: weekly `pg_dump` artifact, 90-day retention (needs `SUPABASE_DB_URL`).
- `docs/SUPABASE_FREE_PLAN_SETUP.md`: full phone-friendly setup guide; `docs/PHONE_SETUP.md` links it.
- Paid features verified absent: no PITR, read replicas, custom domain, log drains, branching, image transformations, `pg_cron` or `pg_net`. Only `uuid-ossp` + `pgcrypto` extensions.

### 3. Admin model (one promotable role)
- The elevated role is simply `admin` across migrations, the `is_admin()` helper, RLS, Edge Functions, UI and docs. No owner-only tier is described in the public repository.
- `UserManagementPage.tsx`: shield action on each user → **Make admin** / **Make creator**, with a confirmation dialog. It is a plain `profiles` update authorised by RLS and the `prevent_role_escalation()` trigger, so:
  - Creators still cannot self-promote.
  - Every change is written to `audit_logs`.
  - The last active admin cannot be demoted or suspended.
- A promoted admin signs in on their own phone and sees **Users & Usage** plus the same processing/stat views.

### 4. License, accessibility & README
- `LICENSE` (MIT), `license` field in all workspace manifests, README license section.
- `ACCESSIBILITY.md` with measured contrast ratios, implemented features and an honest gap list; README links it.
- Code: `prefers-reduced-motion`, skip link, `<nav>` labels, assistant `Escape`/`aria-modal`, `text.muted` raised to `#82828B`, placeholder contrast fixed, `user-scalable=no` removed.
- README has a new "Connect Supabase — login setup & API key" section with the 4-step path and the inline GIF + MP4 walkthrough.
- Documentation accuracy pass: README stack table, `docs/ARCHITECTURE.md` and `docs/DEVELOPMENT.md` now describe the real stack (React + Vite + Capacitor, Supabase, Postgres `FOR UPDATE SKIP LOCKED` job locking, FFmpeg/Whisper/GPT-4o); `.env.example` lists only variables the code reads.

### 5. Assistant knowledge
- `apps/web/src/lib/assistant/knowledge.ts`: topics for free-plan limits, storage full, email confirmation, and "how do I add another admin?". Still an allowlist — no LLM, no network, no key.
- Recorded walkthrough: `.github/workflows/demo-video.yml` drives the built app with Playwright, writes tutorial captions, converts the WebM to MP4 and publishes it to the `demo-latest` release (`clipverse-setup-assistant.mp4` + `frame-14s.png`). It answers *"where do i find my supabase anon key"*. The README, PHONE_SETUP and the free-plan guide link to it.
- README badges are live shields.io endpoints, so stars/forks/issues/CI/last-commit are always what GitHub reports.

## Files Modified (This Session)
- Design: `apps/web/tailwind.config.js`, `apps/web/index.html`, `apps/web/src/index.css`, `apps/web/src/components/brand/Logo.tsx` (**new**), `components/layout/AppShell.tsx`, `components/ui/index.tsx`, `pages/LoginPage.tsx`, `pages/OverviewPage.tsx`, plus token/hex updates in the remaining pages.
- Free plan: `supabase/migrations/0003_free_plan_guardrails.sql` (**new**), `services/worker/src/services/retention.ts` (**new**), `services/worker/src/index.ts`, `services/worker/src/services/processor.ts`, `apps/web/src/pages/UserManagementPage.tsx`, `apps/web/src/pages/ClipsLibraryPage.tsx`, `apps/web/src/lib/supabase.ts`.
- Admin model: `supabase/migrations/0001_initial_schema.sql`, `supabase/migrations/0002_public_access_and_admin_controls.sql`, `supabase/functions/_shared/auth.ts`, `supabase/functions/{invite-user,manage-secrets,admin-user-actions}/index.ts`, `apps/web/src/{App.tsx,contexts/AuthContext.tsx,pages/*}`.
- Ops/docs: `.github/workflows/supabase-keepalive.yml` (**new**), `.github/workflows/supabase-backup.yml` (**new**), `.github/workflows/demo-video.yml` (**new**), `scripts/demo/record-setup-assistant.cjs` (**new**), `LICENSE` (**new**), `ACCESSIBILITY.md` (**new**), `docs/SUPABASE_FREE_PLAN_SETUP.md` (**new**), `docs/PHONE_SETUP.md`, `README.md` (badges, login setup, walkthrough, license), `CHANGELOG.md`, `docs/ROADMAP.md`, `docs/SESSION_HANDOVER.md`.

## Tests Performed and Results
- `pnpm type-check` → **PASSED** (4/4 packages).
- `pnpm test` (Vitest) → **PASSED** (7/7).
- `pnpm --filter @clipverse/web build` (`tsc --noEmit && vite build`) → **PASSED**.
- `pnpm --filter @clipverse/worker build` (`tsc`) → **PASSED**.
- Assistant suites via `tsx`: scope/refusal tests **PASSED**; new topics (free plan, storage full, email confirmation, second admin) **PASSED**; off-topic refusal **PASSED**.
- **Migrations on a real PostgreSQL 18 cluster** (`$TMPDIR/pgdata`, port 5433, stubbed `auth`/`storage`): `0001 → 0002 → 0003` applied with zero errors.
  - Security suite: client-supplied `role` ignored; bootstrap not re-armed after deleting profiles; creator self-promotion blocked; last admin cannot be demoted; admin promote/demote succeeds and is audited.
  - Free-plan suite: per-user quota rejects an over-budget upload ("This account has used 95 of its 250 MB clip storage"); global budget rejects uploads when the budget is lowered; `admin_storage_usage()` returns 0 rows for a non-admin; `housekeeping()` deletes a 40-day-old notification; bucket limit/allowlist applied.

- Phase 14 local checks: `pnpm type-check` passed; `pnpm test` passed (26 tests); web and worker production builds passed; `git diff --check` passed. `pnpm lint` reports no tasks because this repository has no configured lint task.
- Not executable locally: Gradle APK build (validated in GitHub Actions), live Supabase/Edge Function runtime, visual browser check (no desktop browser attached), and the demo recorder (no local Chromium/FFmpeg — it runs in Actions).
- **Demo workflow** (`demo-video.yml`) run 4 times end to end: Playwright install, recording, FFmpeg conversion, GIF build, artifact upload and release publish all green. Preview frames were downloaded and inspected — the Setup screen, assistant panel, question bubble, numbered answer and copy button all render correctly at 720×1600, with no letterboxing.
- **GIF gate verified**: the workflow samples the encoded GIF at 2 s and fails on a decode error or a near-blank frame. Run `47990296134` passed with `gif-frame-2s.png` = 164 KB; the frame was downloaded and inspected — it shows the real Setup screen (lime `Connect & Continue`, URL/key fields) at 320 px wide, so the README preview is not blank.
- **Accessibility pass**: every text token recomputed against the three surfaces (results in `ACCESSIBILITY.md`); `text.muted` now ≥ 4.68:1 and placeholders ≥ 4.68:1. `pnpm --filter @clipverse/web build` passes after the skip link, reduced-motion CSS, dialog `Escape`/`aria-modal`, `<nav>` labels and `user-scalable` change.

## Known Errors / Blockers
1. **No GitHub repo secrets** (`gh secret list` is empty) — `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not baked into the APK, so the installed app opens the Setup screen. Public signup and the redesign in a live APK only work after those two secrets exist.
2. **Signed release APK** still needs `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`.
3. **No Supabase project exists yet** — migrations 0001–0005 and the Edge Functions are unverified against the live service.
4. Apply migration 0005 separately in each customer-owned Supabase project before using gaming mode or performance scores.
5. Run live publish/analytics tests for each enabled provider; API permissions and provider-side IDs can vary by account type and platform policy.
6. **No SMTP configured** — with email confirmations on, public signup silently fails for new users. Either configure SMTP or turn confirmations off (see `docs/SUPABASE_FREE_PLAN_SETUP.md`).
7. `pnpm lint` runs zero tasks (no ESLint config).
8. External clipping providers (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) remain `manual_only` / `unverified`.

## Exact Next Steps
1. Create the free-plan Supabase project; run `0001` through `0005`; deploy `invite-user manage-secrets oauth-connect admin-user-actions`; set `ENCRYPTION_KEY`.
2. Add `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (and optionally `SUPABASE_DB_URL` for backups) to GitHub secrets, then dispatch `android-debug.yml` and install the APK from `debug-latest`.
3. Sign up the first account (becomes admin), sign up a second, confirm the shield action promotes it and the stats are visible on the second device.
4. Configure SMTP (or disable email confirmations) before advertising the app publicly.
5. Deploy the worker so retention/housekeeping timers actually run; confirm storage stays under quota.
6. Add ESLint so `pnpm lint` is meaningful.
