# CLIPVERSE on the Supabase Free Plan

Everything in this guide fits inside Supabase's **Free** plan. No paid add-on,
no Point-in-Time Recovery, no custom domain, no log drain, no branch, no
pg_cron, no pg_net, no image transformations. If you follow the order below you
will not be asked for a card and you cannot be billed.

> The app is built **around** the free limits: the worker deletes expired media,
> uploads are rejected before the 1 GB bucket fills, a daily GitHub Action keeps
> the project from being paused, and a weekly Action makes the backup Supabase
> does not give you.

---

## 1. What the Free plan actually gives you

Checked against Supabase's pricing page (2026):

| Resource | Free plan | Why it matters here |
|---|---|---|
| Price | $0 | No card required |
| Active projects | 2 (paused ones don't count) | One is enough |
| Database | 500 MB, shared CPU, 500 MB RAM | Metadata only — never video |
| File storage | **1 GB**, **50 MB max per file** | This is the limit that runs out first |
| Egress | 5 GB + 5 GB cached per month | Viewing/downloading clips |
| Auth users | 50,000 monthly active | Far beyond early growth |
| Edge Function invocations | 500,000 / month | Invites, OAuth, vault |
| Realtime | 200 concurrent, 2M messages / month | Jobs screen subscribes per user |
| Automatic backups | **None** | `supabase-backup.yml` replaces this |
| Log retention | 1 day | Check errors the same day |
| Idle behaviour | **Paused after 7 days of inactivity** | `supabase-keepalive.yml` prevents this |

Two consequences worth internalising before you start:

1. **Media, not metadata, is the scarce resource.** A 1080×1920 clip is roughly
   3–15 MB, so 1 GB holds roughly 70–300 clips *in total*, across all users.
   CLIPVERSE defaults to a 250 MB per-user cap, a 950 MB global cap and a
   7-day media retention, all configurable (section 7).
2. **Free projects pause.** A paused project returns errors to the app until
   you restore it from the dashboard. The keep-alive workflow below prevents it.

---

## 2. Create the project (phone browser works)

1. Open <https://supabase.com/dashboard> and sign in with GitHub.
2. **New project**
   - Name: `clipverse`
   - Database password: generate a long one and save it in your password
     manager — you need it once for backups.
   - Region: closest to your users.
3. Wait 1–2 minutes for provisioning.

You now have a **project ref**, visible in the URL:
`https://supabase.com/dashboard/project/<project-ref>`.

---

## 3. Run the five migrations — in this order

Supabase dashboard → **SQL Editor** → **New query**. Paste the whole file, press
**Run**, wait for *"Success. No rows returned"*, then repeat for the next one.

| Order | File | What it creates |
|---|---|---|
| 1 | `supabase/migrations/0001_initial_schema.sql` | 16 tables, RLS, private media bucket |
| 2 | `supabase/migrations/0002_public_access_and_admin_controls.sql` | public-signup safety, revocation, per-user usage |
| 3 | `supabase/migrations/0003_free_plan_guardrails.sql` | storage quotas, retention, admin storage report |
| 4 | `supabase/migrations/0004_account_connections.sql` | per-account workspace connection, OAuth/guest profile names |
| 5 | `supabase/migrations/0005_gameplay_and_performance_scoring.sql` | gaming job mode, public-URL pipeline fields, analytics-triggered performance scores |

**Do not enable signups before 0002 has run.** 0001 alone trusts the role value
the client sends at signup; 0002 removes that path. Running them out of order
briefly reopens a privilege-escalation hole, and 0003 will fail because it
extends a function created by 0002. 0004 and 0005 are additive and safe to re-run.

If you prefer the CLI:

```bash
npm i -g supabase
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

### Confirm it worked

Run this in the SQL Editor. It must return at least two rows now
(`storage_budget_mb`, `clip_retention_days`); `bootstrap_admin` appears only
after the first account is created.

```sql
SELECT key, value FROM public.platform_settings
WHERE key IN ('bootstrap_admin', 'storage_budget_mb', 'clip_retention_days')
ORDER BY key;
```

---

## 4. Enable Google, GitHub and guest sign-in

The login screen always shows all four options (Google, GitHub, guest, email),
but each provider has to be enabled once for the project. Until then the app
shows a short explanation instead of a broken button.

### Google

1. Google Cloud Console → **APIs & Services → OAuth consent screen** → External.
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Authorized redirect URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Supabase → **Authentication → Providers → Google**: paste the client ID and
   secret, enable, save.

### GitHub

1. GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Homepage URL: your app origin. Authorization callback URL:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Supabase → **Authentication → Providers → GitHub**: paste the client ID and
   secret, enable, save.

### Guest (anonymous)

Supabase → **Authentication → Sign In / Providers** → enable **Anonymous
sign-ins**. No email is involved; a guest is a real account scoped by RLS. A
guest session cannot be recovered after sign-out, so the app warns before it
lets one go.

### Redirect URLs (required)

Supabase → **Authentication → URL Configuration → Redirect URLs**, add every
place the app runs:

- `http://localhost:5173` — local web development
- `https://<your-deployed-origin>` — hosted web build
- `clipverse://auth-callback` — the Android APK

The APK opens OAuth in the system browser (Google refuses embedded WebViews) and
returns through the `clipverse://` deep link registered at build time. Nothing
needs to be configured on the phone.

### What the app stores

After sign-in the app attaches the Supabase **project URL + anon key** to the
account in `user_connections` (owner-only through RLS) and mirrors it on the
device. The service key is never stored or requested. A device still needs the
project URL once to reach the account, because OAuth authenticates *inside* a
project.

---

## 5. Get the keys — and never swap them

Dashboard → **Project Settings → API**:

| Key | Where it goes | Safe in the APK? |
|---|---|---|
| Project URL | app Setup screen, `VITE_SUPABASE_URL` | Yes |
| `anon` / **publishable** key | app Setup screen, `VITE_SUPABASE_ANON_KEY` | Yes — it is public by design, RLS protects the data |
| `service_role` / **secret** key | worker + Edge Function secrets only | **Never.** It bypasses every RLS policy |

Newer projects label these **publishable** (`sb_publishable_…`) and **secret**
(`sb_secret_…`); older ones say **anon** and **service_role**. Either pair works
with the client used here.

Not sure where they are? Watch the [23-second walkthrough](https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App/releases/download/demo-latest/clipverse-setup-assistant.mp4)
or ask the in-app Setup Assistant: *"where do i find my supabase anon key"*.

---

## 6. Edge Functions and their secrets

```bash
supabase functions deploy invite-user manage-secrets oauth-connect admin-user-actions
supabase secrets set ENCRYPTION_KEY="$(openssl rand -base64 48)"
```

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically into
  every Edge Function. Do not set them by hand.
- `ENCRYPTION_KEY` encrypts saved provider keys (AES-256-GCM). **Changing it
  makes previously saved keys unreadable** — back it up with the database dump.
- Four functions is well inside the Free limit (100 functions per project,
  500,000 invocations/month). Deploying them costs nothing.

The app degrades honestly if a function is missing: revocation still blocks data
through RLS, it just cannot also invalidate already-issued tokens.

---

## 7. Free-plan settings the app reads at runtime

These rows in `platform_settings` are the control panel. Edit them in the SQL
Editor; the worker picks them up on its next sweep.

```sql
-- Keep media for 3 days instead of 7 (more room for new clips)
UPDATE public.platform_settings SET value = '3'::jsonb WHERE key = 'clip_retention_days';

-- Lower the per-user allowance to 150 MB
UPDATE public.platform_settings SET value = '150'::jsonb WHERE key = 'per_user_storage_mb';

-- Keep media forever (only safe while the bucket stays well under 1 GB)
UPDATE public.platform_settings SET value = '0'::jsonb WHERE key = 'clip_retention_days';
```

How each guard behaves:

- **Upload rejection** — the storage trigger fails the upload *before* the
  1 GB project limit, with a message such as
  `This account has used 201 of its 250 MB clip storage.` The clip row is not
  created, so nothing is half-written.
- **Retention** — after `clip_retention_days`, the worker deletes the video and
  thumbnail objects, clears their URLs and stamps `media_purged_at`. The clip
  row, publishing history and platform counts stay, so analytics remain
  correct. A clip with a `scheduled`/`publishing` job is skipped.
- **Housekeeping** — notifications older than 30 days and audit entries older
  than 90 days are deleted hourly by the worker, protecting the 500 MB database.

Media is never sent through the database, so the 500 MB limit is not the one to
worry about — but do not store base64 videos in `clips.storage_url`.

---

## 8. Email confirmation — the one thing that will block public signup

`supabase/config.toml` in this repository defaults to **Option A** below, so a
fresh deployment accepts signups without any SMTP setup. Switch to Option B when
you have a sending domain.

Supabase's **built-in** email sender is rate limited (a couple of messages per
hour) and is meant for testing, not for real users. With **Confirm email** on
(the default), people who register will simply never receive the link.

Pick one, before you advertise the app:

**Option A — no SMTP (fastest, free):**
Dashboard → **Authentication → Providers → Email** → turn **Confirm email**
off. Accounts become usable immediately. Anyone can register with an address
they do not own, which is acceptable for a free tool with RLS-protected data.

**Option B — free SMTP (recommended for a public app):**
Create a free account with a transactional provider (Resend, Brevo and Mailgun
all have free tiers), then Dashboard → **Project Settings → Authentication →
SMTP Settings** → enable custom SMTP and paste the host, port, user, password
and a `From` address on a domain you own. Keep **Confirm email** on.

Either way, also turn on **Allow new users to sign up** in
**Authentication → Providers → Email**. Until you do, the app's *Create account*
tab will return a "signups disabled" error even though the code supports it.

---

## 8a. Authentication email rate limit (10 per recipient per 24 hours)

CLIPVERSE enforces a rate limit of **10 authentication emails per recipient per
rolling 24-hour period**. This covers:

- `password_reset` — forgot password flow
- `email_confirmation` — signup confirmation
- `email_confirmation_resend` — resend confirmation email

### How it works

1. The app calls the `auth-email-guard` Edge Function before Supabase sends any email.
2. The function normalizes the email (lowercase + trim), hashes it with SHA-256
   (the raw email is **never stored or logged**), and atomically increments a
   counter in `public.auth_email_rate_limits` for a rolling 24-hour window.
3. If the counter exceeds 10, the function returns HTTP 429 with:
   `"You have reached the daily authentication email limit. Try again tomorrow."`
4. The client shows a generic message and never reveals whether the email exists.

### Migration

Run `supabase/migrations/0006_auth_email_rate_limits.sql` in the SQL Editor.
It creates the table, enables RLS (deny-all for normal users), and adds an
atomic increment/check function restricted to `service_role`.

### Important limitation

Supabase’s built-in confirmation email is sent internally. This guard protects
CLIPVERSE-initiated requests only — a person could still call the Supabase Auth
API directly. A strict provider-wide limit would require replacing Supabase’s
built-in email delivery with custom SMTP/Resend, which is not implemented
unless explicitly requested.

---

## 9. Keep the free project awake (no paid plan)

Free projects pause after 7 days without database activity. The repository has a
workflow for it:

1. GitHub → **Settings → Secrets and variables → Actions**.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the same two values as
   section 5 — they are also what bakes the backend into the APK).
3. `.github/workflows/supabase-keepalive.yml` runs daily at 06:17 UTC and reads
   one row from `profiles`. That is enough activity to prevent the pause, costs
   nothing, and is skipped automatically when the secrets are absent.

You can also run it by hand: **Actions → Supabase keep-alive → Run workflow**.

---

## 10. Backups without the Pro plan

The Free plan has **no automatic backups**. `.github/workflows/supabase-backup.yml`
runs `pg_dump` weekly and keeps 90 days of artifacts.

1. Add the repository secret `SUPABASE_DB_URL`, using the **direct** connection
   string from **Project Settings → Database → Connection string → URI**
   (port `5432`, replace `[YOUR-PASSWORD]` with the database password).
   Do **not** use the transaction pooler on port `6543`; `pg_dump` does not work
   through it.
2. Run the workflow once manually and confirm the artifact downloads.
3. Restore when needed:

```bash
gunzip clipverse-YYYYMMDD-HHMM.sql.gz
psql "$SUPABASE_DB_URL" -f clipverse-YYYYMMDD-HHMM.sql
```

Include `ENCRYPTION_KEY` in whatever you use to store the database password:
the dump contains encrypted provider keys, and they are useless without it.

> **What the dump does and does not cover.** It contains the `public` schema:
> profiles, jobs, clips, analytics, settings and audit logs. It does **not**
> contain the login records in `auth` or the video files in Storage, and free-plan
> Supabase has no way to export passwords. After a real data loss, recreate the
> project, run `0001`–`0003`, let users sign up again, and treat the dump as the
> record of what was produced. Two practical rules follow: keep `ENCRYPTION_KEY`
> with the password, and never let the project pause for 7 days (the keep-alive
> workflow exists for exactly that reason).

---

## 11. Point the app at the project

Two paths, and the second is the one to use for an APK you hand to other people:

**In the app:** open the Setup screen, paste the Project URL and the anon key,
save. Stored on the device only.

**In the build (recommended):** GitHub → **Settings → Secrets and variables →
Actions** → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then run
**Build Android Debug APK**. Every install is configured out of the box.
The older names `SUPABASE_URL` / `SUPABASE_ANON_KEY` are still honoured, so
either pair works — you do not need both.

---

## 12. First-run verification

1. Sign up. In a fresh project the **first account becomes Admin exactly
   once** (`platform_settings.bootstrap_admin`). Every later account is a
   Creator.
2. Sign up a second account in a different browser or profile.
3. As the admin open **Users & Usage**: two users, `0` clips, storage
   meter at `0 MB / 950 MB`.
4. Tap the shield icon beside the second account → **Make admin**. Sign in as
   that account on another phone: it now sees the same **Users & Usage** page
   and every creator's stats. Demote it again with the same shield icon.
5. Create a job as the Creator, then confirm the clip appears and the meter
   moves.
6. Suspend the Creator: their app shows **Access revoked** and their session
   stops seeing rows. Restore them; the data is intact.
7. Check the SQL Editor:

```sql
-- Should list both users and their storage
SELECT email, role, is_active, clips_total, storage_bytes FROM public.admin_user_usage();

-- Should print the bucket limits
SELECT id, file_size_limit, allowed_mime_types FROM storage.buckets;
```

---

## 13. Staying inside the limits — practical rules

- **Do not enable** Point-in-Time Recovery, read replicas, custom domains, log
  drains, branching, or image transformations. All are paid. Nothing in the app
  calls them.
- **Do not rely on pg_cron or pg_net.** They are not used. Timing work is done
  by the worker, which you already run for FFmpeg.
- **Do not raise `storage_budget_mb` above 1000.** The trigger exists to fail
  early; the actual project restriction is worse than a rejected upload.
- **Do not upload source videos to Supabase.** The worker downloads them from
  the source URL and works on disk. Only finished clips and thumbnails enter
  the bucket.
- **Watch egress.** 5 GB/month is roughly 300–800 clip views. Send clips to
  YouTube/TikTok and let those platforms serve them; the in-app player is for
  review, not distribution.
- **A second free project** is useful for testing. Pause it when idle; paused
  projects do not count against the limit of two.

---

## 14. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `signups disabled` on Create account | Dashboard toggle off | Authentication → Providers → Email → enable signups |
| User never receives the confirmation email | Built-in SMTP rate limit | Section 8, option A or B |
| `function admin_user_usage does not exist` | 0002 not applied | Run the SQL Editor migrations in order |
| `This account has used … MB of its … clip storage` | Per-user cap reached | Delete clips, or raise `per_user_storage_mb` |
| `CLIPVERSE storage is full` | Global cap reached | Lower `clip_retention_days`; wait for the worker sweep |
| Project works, then fails after a week idle | Free pause | Restore in dashboard; enable keep-alive workflow |
| `Invalid JWT` | URL/key from different projects | Re-copy both values together |
| Edge Function returns 401 | Missing JWT or wrong project | Redeploy with `supabase functions deploy`, check secrets |
| Storage 403 on read | Suspended account or wrong owner path | Check `profiles.is_active`, confirm the file lives under the user id |

The in-app **Setup Assistant** answers these from the same knowledge base, so it
stays consistent with this document.
