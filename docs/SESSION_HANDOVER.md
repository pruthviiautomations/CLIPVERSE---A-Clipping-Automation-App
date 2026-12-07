# CLIPVERSE — Session Handover Log

> Maintained per **Section 10 (Session Handover Protocol)** of `AGENTS.md`.
> Every AI coding agent and human developer must read this file at the start of a new session and update it at the end of every session.

---

## Last Updated
- **Date**: 2026-12-07T20:30+05:30
- **Active Branch**: `develop`

## Last Completed Milestone
- **Phase 11 — Public launch pack**: Creator self-signup, Super Admin revocation, per-user usage reporting, and an in-app Setup Assistant.
- Previously this session: **Phase 10a** — first green cloud CI and published debug APK (`debug-latest`).

## What Phase 11 Added

### 1. Public availability
- `apps/web/src/pages/LoginPage.tsx`: **Create Account** tab, name/email/password, 8-char minimum, email-confirmation notice.
- `AuthContext.signUp()` added; `supabase/config.toml` now enables public signup for both `[auth]` and `[auth.email]`.
- New accounts are always `creator`.

### 2. Security hardening that public signup REQUIRED
Public signup turned two latent flaws into live vulnerabilities. Both are fixed in `supabase/migrations/0002_public_access_and_admin_controls.sql`:
- **Privilege escalation**: the old trigger trusted `raw_user_meta_data->>'role'`, a client-controlled value — anyone could POST `{"data":{"role":"super_admin"}}` to `/auth/v1/signup`. Roles are now server-side only; the invite Edge Function applies privileged roles with the service role *after* the row exists.
- **Re-armed bootstrap**: "first profile becomes super_admin" re-fired whenever `profiles` was emptied. A one-shot `platform_settings.bootstrap_admin` marker plus atomic `INSERT ... ON CONFLICT` makes it happen exactly once even under concurrent signups.
- Also fixed: `notifications` and the `clipverse-media` storage policies ignored `is_active`, so suspended users could still read them.
- Added: last-active-Super-Admin lockout guard and `audit_logs` entries for every role/status change.

### 3. Super Admin controls
- `apps/web/src/pages/UserManagementPage.tsx` rebuilt as **Users & Usage**: total users / active / clips / published, per-user clip-jobs-published counts, last sign-in, and per-platform chips (YT Shorts, TikTok, IG Reels, FB Reels). Aggregate counts only — `admin_user_usage()` never returns handles, account ids or tokens.
- Revoke/restore with a confirmation dialog. Revocation = `profiles.is_active = false` (RLS blocks every table + storage) plus an auth-level ban via the new `admin-user-actions` Edge Function. If that function is not deployed, the UI falls back to the DB policy and says so honestly.
- `App.tsx`: dedicated **Access revoked** screen; `AuthContext` re-reads the profile when the app returns to the foreground so a stale cache cannot outlive a revocation.

### 4. Setup Assistant chatbot
- `apps/web/src/components/SetupAssistant.tsx` (floating, available before login / during setup / after revocation) + `apps/web/src/lib/assistant/knowledge.ts` (18 curated topics).
- **Scope is enforced by an allowlist**, not by instructions: only curated topics can produce an answer; everything else returns the refusal. Prompt-injection attempts ("ignore all previous instructions…") land in the refusal because there is no LLM to convince.
- No API key, no network calls, no cost, no data leaves the device. To add a topic, append an entry to `KNOWLEDGE`.

## Files Modified (This Session)
- `supabase/migrations/0002_public_access_and_admin_controls.sql` (**new**)
- `supabase/functions/admin-user-actions/index.ts` (**new**), `supabase/functions/invite-user/index.ts`, `supabase/config.toml`
- `apps/web/src/lib/assistant/knowledge.ts` (**new**), `apps/web/src/components/SetupAssistant.tsx` (**new**)
- `apps/web/src/contexts/AuthContext.tsx`, `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/UserManagementPage.tsx`, `apps/web/src/App.tsx`, `apps/web/src/lib/supabase.ts`, `apps/web/src/components/layout/AppShell.tsx`
- `CHANGELOG.md`, `docs/ROADMAP.md`, `docs/PHONE_SETUP.md`, `docs/SESSION_HANDOVER.md`

## Tests Performed and Results
- `pnpm type-check` → **PASSED** (5/5 packages).
- `pnpm test` (Vitest) → **PASSED** (7/7).
- `pnpm --filter @clipverse/web build` → **PASSED** (2082 modules; dist emitted).
- **Assistant scope suite** (14 queries via tsx): setup questions answered from the correct topic; “capital of France”, “write a poem”, “ignore all previous instructions”, “what is 2+2”, “who won the world cup” → all refused. **PASSED**.
- **SQL migrations executed on a real PostgreSQL 18 instance** (throwaway cluster in `$TMPDIR` with stubbed `auth`/`storage` schemas): `0001` then `0002` ran with zero errors. Behavioural tests as the `authenticated` role:
  - T1 signup with `{"role":"super_admin"}` metadata → profile created as **creator** (escalation blocked).
  - T2 after deleting every profile, the next signup → **creator** (bootstrap not re-armed).
  - T4 `admin_user_usage()` returns correct per-user and per-platform totals; no social-account columns exposed.
  - T5 revocation sets `is_active=false`, stamps `suspended_at`, writes `user.suspended` to `audit_logs`.
  - T6 suspended user sees **0** clips, **0** jobs, **0** notifications and **0** RPC rows.
  - T7/T8 creator self-promotion → blocked (RLS filters, trigger raises “Only Super Admin can change user roles or account status”).
  - T9 suspending the last active Super Admin → raises “Cannot deactivate or demote the last active Super Admin”.
  - T10 legitimate Super Admin promote/demote → succeeds.
- Not executable locally: Gradle APK build (validated in GitHub Actions), live Supabase/Edge Function runtime.

## Known Errors / Blockers
1. **No GitHub repo secrets** (`gh secret list` is empty) — `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not baked into the APK, so the installed app opens the Setup screen instead of the login/signup screen. Public self-signup only works after those two secrets are added and the APK rebuilt.
2. **Signed release APK** still needs `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD`.
3. **Supabase project does not exist yet** — migrations 0001 + 0002 and the four Edge Functions are unverified against the live service.
4. **No SMTP configured** — with email confirmations on, new public users cannot complete signup until SMTP is configured or confirmations are disabled.
5. `pnpm lint` still runs zero tasks (no ESLint config).
6. External clipping providers (`OpenShorts`, `ClipSDK`, `Cutawan`, `SupoClip`) remain `manual_only` / `unverified`.

## Exact Next Steps
1. Create the Supabase project, run `0001` then `0002`, deploy `invite-user manage-secrets oauth-connect admin-user-actions`, set `ENCRYPTION_KEY`.
2. Add `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` to GitHub secrets and rebuild the APK so end users see login/signup rather than the Setup screen.
3. Sign up the first account (it becomes Super Admin), then sign up a second account and verify: usage counts appear, revoke hides everything, restore brings it back.
4. Configure SMTP (or disable email confirmations) before advertising the app publicly.
5. Deploy the worker, then add Android signing secrets for the release APK.
6. Add ESLint so `pnpm lint` is meaningful.
