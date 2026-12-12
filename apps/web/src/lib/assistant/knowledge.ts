/**
 * CLIPVERSE Setup Assistant — knowledge base + strict scope matching.
 *
 * The assistant is deliberately NOT a general-purpose chatbot. It can only
 * answer from this curated allowlist of CLIPVERSE setup / troubleshooting
 * topics; anything else falls through to an explicit refusal. That is the only
 * reliable way to enforce "setup and troubleshooting questions only", because a
 * free-form LLM can always be talked out of a prompt-level restriction.
 *
 * To teach it a new topic, add an entry here — no other code changes needed.
 */

export interface KnowledgeAnswer {
  id: string;
  title: string;
  keywords: string[];
  summary: string;
  steps?: string[];
  code?: { label?: string; language: string; content: string };
  links?: { label: string; url: string }[];
}

export const OUT_OF_SCOPE_REPLY =
  "I can only help with CLIPVERSE setup and troubleshooting — things like creating your Supabase database, connecting the app, deploying the worker, or fixing a failed APK build. " +
  "I can't answer general questions, and I won't share or guess passwords or API keys. Try one of the suggestions below, or ask about a setup step.";

export const GREETING_REPLY =
  "Hi! I'm the CLIPVERSE Setup Assistant. I walk through Supabase setup, app connection, cloud worker deployment and build problems. What step are you on?";

export const KNOWLEDGE: KnowledgeAnswer[] = [
  {
    id: 'create-supabase-project',
    title: 'Create the Supabase database',
    keywords: [
      'create supabase', 'supabase project', 'new project', 'set up supabase', 'setup supabase',
      'database setup', 'create database', 'make database', 'supabase database', 'backend setup',
      'where do i start', 'get started', 'initial setup', 'first setup',
    ],
    summary:
      'CLIPVERSE stores everything in Supabase (Postgres + Auth + Storage). One project is enough for all users of your deployment.',
    steps: [
      'Open supabase.com and sign in with GitHub.',
      'Click "New project", name it clipverse, pick the region closest to your users, and save the database password somewhere safe.',
      'Wait 1-2 minutes for provisioning.',
      'Open SQL Editor → New query, paste the contents of supabase/migrations/0001_initial_schema.sql, then run it.',
      'Repeat with supabase/migrations/0002_public_access_and_admin_controls.sql (public signup, admin revocation, usage stats).',
      'Repeat with supabase/migrations/0003_free_plan_guardrails.sql (storage quotas, media retention, storage reporting). Run them in this order.',
      'Go to Project Settings → API and copy the Project URL and the anon public key.',
      'Paste both into the CLIPVERSE app Setup screen, or add them as GitHub Actions secrets so they are baked into the APK.',
    ],
    links: [{ label: 'Supabase dashboard', url: 'https://supabase.com/dashboard' }],
  },
  {
    id: 'run-migrations',
    title: 'Run the SQL migrations (tables + security)',
    keywords: [
      'migration', 'migrations', 'sql', 'schema', 'run sql', 'sql editor', 'import database',
      'tables missing', 'relation does not exist', 'table does not exist', 'error 42p01',
      'initial schema',
    ],
    summary:
      'Both migration files are idempotent and must run in order. Without 0002, public signup is unsafe and admin tools are missing.',
    steps: [
      'Supabase dashboard → SQL Editor → New query.',
      'Paste all of supabase/migrations/0001_initial_schema.sql and click Run. Expect "Success. No rows returned".',
      'New query again, paste supabase/migrations/0002_public_access_and_admin_controls.sql and Run.',
      'New query again, paste supabase/migrations/0003_free_plan_guardrails.sql and Run. It must run last: it extends a function created by 0002.',
      'Check Table Editor: you should see profiles, processing_jobs, clips, publishing_jobs, social_accounts, platform_settings and the rest.',
    ],
    code: {
      language: 'bash',
      label: 'Or from a terminal with the Supabase CLI',
      content:
        'supabase link --project-ref <your-project-ref>\nsupabase db push',
    },
  },
  {
    id: 'get-api-credentials',
    title: 'Find the Supabase URL and anon key',
    keywords: [
      'anon key', 'api key', 'api keys', 'project url', 'supabase url', 'credentials',
      'connect app', 'app cannot connect', 'cannot connect', 'not configured', 'setup screen',
      'vite_supabase', 'supabase key', 'where is anon',
    ],
    summary:
      'The app needs exactly two values: the Project URL and the anon public key. Never put the service_role key in the app.',
    steps: [
      'Supabase dashboard → Project Settings → API.',
      'Copy "Project URL" (looks like https://abcdefgh.supabase.co).',
      'Copy the "anon" / "public" key (a long JWT).',
      'In the app: Setup screen → paste both → Save (it reloads).',
      'In GitHub: Settings → Secrets and variables → Actions → add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY so every APK build has them baked in.',
    ],
    code: {
      language: 'text',
      label: 'What goes where',
      content:
        'App / APK build      -> VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (anon key is public by design)\n' +
        'Cloud worker / Edge  -> SUPABASE_SERVICE_ROLE_KEY (server only, never in the app)',
    },
  },
  {
    id: 'enable-google',
    title: 'Enable Google sign-in',
    keywords: [
      'google', 'google sign-in', 'google login', 'sign in with google',
      'continue with google', 'google oauth', 'google provider', 'unsupported provider',
      'provider is not enabled', 'google not working',
    ],
    summary:
      'Google must be enabled in Supabase before the "Continue with Google" button works. Google also requires the OAuth callback URL to be in your redirect allow-list.',
    steps: [
      'Google Cloud Console → APIs & Services → OAuth consent screen → set to External.',
      'Credentials → Create credentials → OAuth client ID → Web application.',
      'Authorized redirect URI: https://<your-project-ref>.supabase.co/auth/v1/callback',
      'Supabase dashboard → Authentication → Providers → Google: paste Client ID and secret, enable, save.',
      'Supabase dashboard → Authentication → URL Configuration → add redirect URLs:',
      '  • clipverse://auth-callback (Android APK)',
      '  • http://localhost:3000 (local web development)',
      '  • https://<your-production-domain> (production)',
    ],
    links: [{ label: 'Supabase providers', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'enable-github',
    title: 'Enable GitHub sign-in',
    keywords: [
      'github', 'github sign-in', 'github login', 'sign in with github',
      'continue with github', 'github oauth', 'github provider',
    ],
    summary:
      'GitHub must be enabled in Supabase before the "Continue with GitHub" button works. GitHub also requires the OAuth callback URL in your redirect allow-list.',
    steps: [
      'GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.',
      'Authorization callback URL: https://<your-project-ref>.supabase.co/auth/v1/callback',
      'Supabase dashboard → Authentication → Providers → GitHub: paste Client ID and secret, enable, save.',
      'Supabase dashboard → Authentication → URL Configuration → add redirect URLs:',
      '  • clipverse://auth-callback (Android APK)',
      '  • http://localhost:3000 (local web development)',
      '  • https://<your-production-domain> (production)',
    ],
    links: [{ label: 'Supabase providers', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'enable-anonymous',
    title: 'Enable guest (anonymous) sign-in',
    keywords: [
      'guest', 'guest sign-in', 'anonymous', 'continue as guest', 'anonymous sign-in',
      'guest disabled', 'anonymous sign-ins are disabled', 'guest sign-in is disabled',
    ],
    summary:
      'Guest accounts are anonymous Supabase users stored on the current device/session. They cannot be recovered after sign-out unless the user links an identity. Anonymous sign-ins must be enabled in every customer-owned Supabase project.',
    steps: [
      'Supabase dashboard → Authentication → Sign In / Providers.',
      'Enable "Anonymous sign-ins" and Save.',
      'No email or password is involved — a guest is a real account scoped by Row Level Security.',
      'Warning: signing out as a guest is irreversible unless an email identity is linked.',
    ],
  },
  {
    id: 'redirect-urls',
    title: 'Configure redirect URLs for OAuth',
    keywords: [
      'redirect url', 'redirect urls', 'callback url', 'oauth callback', 'url configuration',
      'clipverse://auth-callback', 'localhost:3000', 'redirect not allowed', 'invalid redirect uri',
    ],
    summary:
      'The app uses clipverse://auth-callback as its custom scheme on Android. It must be listed in Supabase → Authentication → URL Configuration along with your web origins.',
    steps: [
      'Supabase dashboard → Authentication → URL Configuration → Redirect URLs.',
      'Add every URL the app can run on:',
      '  • clipverse://auth-callback — Android APK deep link',
      '  • http://localhost:3000 — local web development',
      '  • https://<your-production-domain> — hosted web build',
      'Google refuses OAuth inside embedded WebViews, so Android always opens the system browser and returns through this deep link.',
    ],
  },
  {
    id: 'email-rate-limit',
    title: 'Authentication email daily limit',
    keywords: [
      'email limit', 'daily limit', 'rate limit', 'authentication email', 'password reset limit',
      'confirmation email limit', 'too many emails', 'email limit reached',
    ],
    summary:
      'CLIPVERSE limits authentication emails to 10 requests per recipient per rolling 24-hour period. This covers password reset, email confirmation, and resend confirmation. The limit uses a SHA-256 hash of the email — the raw address is never stored.',
    steps: [
      'If you hit the limit: "You have reached the daily authentication email limit. Try again tomorrow."',
      'The limit resets after the rolling 24-hour window expires.',
      'Important: Supabase’s built-in confirmation email is sent internally, so this guard protects CLIPVERSE-initiated requests only. A strict provider-wide limit would require replacing Supabase’s built-in email delivery with custom SMTP — not done unless explicitly requested.',
    ],
  },
  {
    id: 'public-signup',
    title: 'Enable public signup',
    keywords: [
      'public signup', 'signup', 'sign up', 'open registration', 'allow new users',
      'new user cannot register', 'cannot create account', 'registration disabled',
      'invite only', 'publicly available', 'let people join',
    ],
    summary:
      'Public signup is a Supabase Auth setting. Once enabled, anyone can create a Creator account — Admin rights are still granted only by the server.',
    steps: [
      'Supabase dashboard → Authentication → Providers → Email.',
      'Turn ON "Allow new users to sign up" and Save.',
      'Apps built after this change show a "Create account" tab on the login screen.',
      'Every new account is created with role = creator. The very first account in a fresh project becomes Admin exactly once.',
    ],
    links: [{ label: 'Authentication settings', url: 'https://supabase.com/dashboard/project/_/auth/providers' }],
  },
  {
    id: 'first-admin',
    title: 'Who is the admin, and how do I add another one?',
    keywords: [
      'admin', 'admin id', 'admin account', 'first admin', 'become admin',
      'no admin', 'admin missing', 'who is admin', 'admin login', 'admin password',
      'promote user', 'make user admin', 'add admin', 'second admin', 'another admin',
    ],
    summary:
      'The first account created in a fresh project becomes admin automatically, once. After that, any admin can promote another account — so you can watch every creator’s stats from a second phone.',
    steps: [
      'Create the account first (app signup or Supabase → Authentication → Users → Add user).',
      'Check Table Editor → profiles: the first row must have role = admin.',
      'A one-shot marker in platform_settings (bootstrap_admin) prevents a second automatic promotion — even if all profiles are deleted later.',
      'To promote somebody: sign in as an admin → Users & Usage → shield icon on that user → Make admin.',
      'They then sign in on their own phone and see the same Users & Usage page with every creator’s stats. The shield icon also demotes them again.',
    ],
    code: {
      language: 'sql',
      label: 'Or promote directly in the SQL Editor',
      content:
        "UPDATE public.profiles\nSET role = 'admin'\nWHERE email = 'you@example.com';",
    },
  },
  {
    id: 'revoke-access',
    title: 'Suspend or restore a user',
    keywords: [
      'revoke', 'suspend', 'ban', 'block user', 'remove access', 'disable account',
      'deactivate user', 'kick user', 'restore access', 'reactivate', 'delete user',
      'user management',
    ],
    summary:
      'Admin → User Management. Suspending flips profiles.is_active to false, which instantly blocks every row and file through Row Level Security.',
    steps: [
      'Open User Management (Admin only).',
      'Press the ban button on a user and confirm.',
      'Their app shows "Access revoked" and their session is invalidated as soon as the auth ban applies.',
      'For a hard ban that also invalidates existing tokens, deploy supabase/functions/admin-user-actions.',
      'Press the restore button to reactivate — no data is deleted.',
    ],
    code: {
      language: 'bash',
      label: 'Deploy the account-action function',
      content: 'supabase functions deploy admin-user-actions',
    },
  },
  {
    id: 'user-usage-stats',
    title: 'See how many clips users made, and on which platforms',
    keywords: [
      'usage', 'how many clips', 'clip count', 'stats', 'statistics', 'analytics per user',
      'which platform', 'platform usage', 'who clipped', 'user activity', 'report',
    ],
    summary:
      'User Management shows per-user totals and a platform breakdown (YouTube Shorts / TikTok / IG Reels / FB Reels) computed by the admin_user_usage() SQL function.',
    steps: [
      'Sign in as Admin → User Management.',
      'Each card shows clips generated, published count, and per-platform numbers.',
      'Only aggregate counts are returned — connected account handles and tokens are never exposed to this view.',
    ],
  },
  {
    id: 'deploy-edge-functions',
    title: 'Deploy Edge Functions',
    keywords: [
      'edge function', 'functions deploy', 'invite-user', 'manage-secrets', 'oauth-connect',
      'function not found', 'failed to send a request', 'functions invoke', 'deploy function',
      'admin-user-actions',
    ],
    summary:
      'Edge Functions handle invites, encrypted API keys and OAuth. They must be deployed separately from the database.',
    steps: [
      'Install the CLI and log in: npm i -g supabase, then supabase login.',
      'Link the project: supabase link --project-ref <ref>.',
      'Deploy: supabase functions deploy invite-user manage-secrets oauth-connect admin-user-actions.',
      'Set the secrets listed below (Dashboard → Edge Functions → Secrets).',
    ],
    code: {
      language: 'bash',
      label: 'Required secrets',
      content:
        'supabase secrets set ENCRYPTION_KEY=<32+ random characters>\n' +
        '# SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically',
    },
  },
  {
    id: 'encryption-key',
    title: 'Generate the ENCRYPTION_KEY',
    keywords: [
      'encryption key', 'encryption_key', 'encrypt', 'secret key', 'vault', 'aes',
      'generate key', 'random string',
    ],
    summary:
      'ENCRYPTION_KEY encrypts saved provider API keys (AES-256-GCM) inside the service_credentials table. If it changes, previously saved keys can no longer be decrypted.',
    steps: [
      'Generate a long random value.',
      'Store it as an Edge Function secret — never in the app or the repo.',
    ],
    code: {
      language: 'bash',
      label: 'Generate 48 random characters',
      content:
        "openssl rand -base64 48\nsupabase secrets set ENCRYPTION_KEY=\"$(openssl rand -base64 48)\"",
    },
  },
  {
    id: 'build-apk',
    title: 'Build and download the APK',
    keywords: [
      'apk', 'build apk', 'download apk', 'android build', 'gradle', 'release apk',
      'debug apk', 'install app', 'github actions', 'workflow', 'artifact',
    ],
    summary:
      'The APK is built in GitHub Actions, not on the phone. Debug builds publish automatically to the debug-latest release.',
    steps: [
      'Push to develop (or run the workflow manually from the Actions tab).',
      'Wait for "Build Android Debug APK" to finish green.',
      'Download CLIPVERSE-debug-v<version>.apk from Releases → debug-latest, or from the run’s Artifacts.',
      'On the phone, allow "Install unknown apps" for your browser/file manager, then open the APK.',
    ],
    code: {
      language: 'bash',
      label: 'From a terminal with GitHub CLI',
      content: 'gh workflow run android-debug.yml\ngh release download debug-latest --pattern "*.apk"',
    },
  },
  {
    id: 'release-apk-signing',
    title: 'Signed release APK (keystore secrets)',
    keywords: [
      'signed apk', 'release build', 'keystore', 'keytool', 'signing', 'ANDROID_KEYSTORE_BASE64',
      'store password', 'key alias', 'upload key', 'play store',
    ],
    summary:
      'The release workflow refuses to run until four signing secrets exist, because shipping an unsigned release build is not safe.',
    steps: [
      'Create a keystore with the command below and keep the file private.',
      'Base64-encode it and add all four GitHub secrets.',
      'Run the "Build Android Release APK" workflow with a tag such as v0.1.0.',
    ],
    code: {
      language: 'bash',
      label: 'Create + encode a keystore',
      content:
        "keytool -genkeypair -v -keystore release.keystore -alias clipverse -keyalg RSA -keysize 2048 -validity 10000\n" +
        'base64 -w0 release.keystore   # paste into ANDROID_KEYSTORE_BASE64',
    },
  },
  {
    id: 'worker-deploy',
    title: 'Deploy the 24/7 cloud worker',
    keywords: [
      'worker', 'docker', 'deploy worker', 'railway', 'fly.io', 'vps', '24/7', 'server',
      'processing', 'ffmpeg', 'openai key', 'whisper',
    ],
    summary:
      'The worker is the only component that needs FFmpeg, OpenAI and the service-role key. It must run on a server, never on the phone.',
    steps: [
      'Build the image from services/worker/Dockerfile.',
      'Set the environment variables listed below on your host (Railway, Fly.io, or a VPS).',
      'Start one instance, then confirm GET /health returns ok.',
      'Set GROQ/OpenAI keys in the app Connections screen instead if you prefer the encrypted vault.',
    ],
    code: {
      language: 'bash',
      label: 'Required worker environment',
      content:
        'SUPABASE_URL=...\nSUPABASE_SERVICE_ROLE_KEY=...\nOPENAI_API_KEY=...\nWORKER_ID=worker-1\nHEALTH_PORT=8080',
    },
  },
  {
    id: 'connect-platforms',
    title: 'Connect YouTube, TikTok, Instagram or Facebook',
    keywords: [
      'youtube', 'tiktok', 'instagram', 'facebook', 'reels', 'shorts', 'oauth', 'connect account',
      'publish', 'social account', 'upload clip', 'permission denied platform',
    ],
    summary:
      'Publishing uses official OAuth apps, so each platform must approve your developer app before real uploads work.',
    steps: [
      'Create a developer app per platform (Google Cloud Console for YouTube; TikTok for Developers; Meta for Developers).',
      'Request the upload scopes (YouTube: youtube.upload; TikTok: video.publish; Meta: pages + instagram_content_publish).',
      'Add the client id/secret in the app Connections screen, then connect the account.',
      'Store the returned tokens in social_accounts — they are encrypted by the worker/Edge Functions.',
    ],
  },
  {
    id: 'password-reset',
    title: 'Forgot password / cannot sign in',
    keywords: [
      'password', 'forgot password', 'reset password', 'wrong password', 'invalid credentials',
      'cannot login', 'cannot sign in', 'login failed', 'account locked', 'email not confirmed',
      'confirm email',
    ],
    summary:
      'Passwords are hashed by Supabase and can never be read back — not by the app, not by the Admin, not by this assistant. They can only be reset.',
    steps: [
      'Supabase dashboard → Authentication → Users → find the user → "Reset password" (or "Send magic link").',
      'If new accounts cannot sign in yet, check Authentication → Providers → Email: "Confirm email" must either be off or SMTP must be configured.',
      'If the account shows as suspended, an Admin must restore it in User Management.',
    ],
  },
  {
    id: 'free-plan-limits',
    title: 'Does CLIPVERSE work on the Supabase Free plan?',
    keywords: [
      'free plan', 'free tier', 'free supabase', 'no money', 'cost', 'pricing', 'paid plan',
      'billing', 'credit card', 'quota', 'limits', '500 mb', '1 gb storage', 'upgrade',
      'keep project awake', 'project paused', 'paused project',
    ],
    summary:
      'Yes. Everything in CLIPVERSE fits the Free plan: 500 MB database, 1 GB file storage, 50 MB per file, 500,000 Edge Function calls and 2M realtime messages a month. No paid add-on is used.',
    steps: [
      'Free projects pause after 7 days without activity. Run the "Supabase keep-alive" GitHub Action daily to prevent it.',
      'The Free plan has no automatic backups. Run the "Supabase backup" workflow weekly to keep a pg_dump artifact on GitHub.',
      'Storage is the limit that runs out first: the worker deletes media older than clip_retention_days (7 by default) and keeps the clip row for analytics.',
      'Uploads are rejected by a database trigger before the 1 GB bucket fills, so the project never gets restricted.',
      'Do not enable Point-in-Time Recovery, read replicas, custom domains, log drains, branching or image transformations — those are paid and the app does not need them.',
    ],
    code: {
      language: 'sql',
      label: 'Current free-plan settings',
      content:
        "SELECT key, value FROM public.platform_settings\nWHERE key IN ('storage_budget_mb','per_user_storage_mb','clip_retention_days');",
    },
  },
  {
    id: 'storage-full',
    title: 'Fix "storage is full" / upload rejected',
    keywords: [
      'storage full', 'quota exceeded', 'upload rejected', 'out of space', 'clip storage',
      'delete old clips', 'storage usage', 'media expired', 'storage trigger',
    ],
    summary:
      'Two independent caps protect the Free 1 GB bucket: per user (250 MB by default) and global (950 MB). Hitting either rejects the upload before Supabase restricts the project.',
    steps: [
      'Admin → Users & Usage shows the clip storage meter and per-user usage.',
      'Delete clips you no longer need, or lower clip_retention_days so the worker sweeps sooner.',
      'Raise per_user_storage_mb only if the global meter has room; never raise storage_budget_mb above 1000.',
      '"Media expired — kept for analytics" means retention removed the video but kept the row; that is expected.',
    ],
    code: {
      language: 'sql',
      label: 'Free space immediately',
      content:
        "UPDATE public.platform_settings SET value = '2'::jsonb WHERE key = 'clip_retention_days';\n" +
        "SELECT used_bytes, budget_bytes, object_count FROM public.admin_storage_usage();",
    },
  },
  {
    id: 'email-confirmation',
    title: 'Users cannot confirm their email after signup',
    keywords: [
      'confirm email', 'email confirmation', 'confirmation link', 'no email', 'smtp',
      'verification email', 'email not received', 'signup email', 'resend', 'brevo',
    ],
    summary:
      "Supabase's built-in mail sender is rate limited to a couple of messages per hour and is meant for testing. With Confirm email on, real users often never get the link.",
    steps: [
      'Fastest free fix: Authentication → Providers → Email → turn "Confirm email" off. Accounts work immediately.',
      'Production fix: Project Settings → Authentication → SMTP Settings, enable custom SMTP with a free provider (Resend, Brevo, Mailgun), then keep confirmation on.',
      'Also confirm "Allow new users to sign up" is enabled, otherwise Create account fails with a signups-disabled error.',
      'After changing either setting, existing unconfirmed accounts can sign in again once confirmed or once confirmation is disabled.',
    ],
  },
  {
    id: 'rls-errors',
    title: 'Fix "row-level security" / permission errors',
    keywords: [
      'row level security', 'rls', 'permission denied', '42501', 'not authorized', 'policy',
      'forbidden', 'no rows returned', 'unauthorized', 'jwt', 'invalid jwt', '401',
    ],
    summary:
      'Almost every "permission denied" in CLIPVERSE means one of: missing migration 0002, a suspended account, or a row owned by a different user.',
    steps: [
      'Confirm both migrations ran (0001 then 0002).',
      'Check profiles.is_active for the signed-in user — suspended accounts are blocked by RLS everywhere.',
      'Confirm you are not using the anon key where a user session is required.',
      'Invalid JWT usually means the project URL/key pair is from different projects — re-copy both.',
    ],
    code: {
      language: 'sql',
      label: 'Check the current user',
      content: "SELECT id, email, role, is_active FROM public.profiles WHERE id = auth.uid();",
    },
  },
  {
    id: 'apk-build-failures',
    title: 'APK build failed — common causes',
    keywords: [
      'build failed', 'workflow failed', 'ci failed', 'lockfile', 'pnpm', 'setup-android',
      'sdkmanager', 'gradle failed', 'java version', 'jvm', 'compilation error', 'yaml',
      'no jobs', 'android sdk',
    ],
    summary:
      'The pipeline has a known set of failure modes; each has a specific fix rather than a retry.',
    steps: [
      '"Dependencies lock file is not found" → pnpm-lock.yaml is missing; commit it and use --frozen-lockfile.',
      '"ERR_PNPM_IGNORED_BUILDS" → approve the build script in pnpm-workspace.yaml (allowBuilds).',
      'Workflow fails in 0s with no jobs → the YAML is invalid; run actionlint before pushing.',
      '"Failed to find package \'tools\'" → use android-actions/setup-android@v4 or newer.',
      'Gradle JVM errors → Java 21 must be the default (actions/setup-java@v5).',
      'TypeScript errors → run pnpm type-check locally first.',
    ],
  },
  {
    id: 'assistant-scope',
    title: 'What this assistant can do',
    keywords: [
      'who are you', 'what can you do', 'help', 'scope', 'assistant', 'chatbot', 'bot',
      'what can i ask', 'how do you work',
    ],
    summary:
      'I am the built-in CLIPVERSE Setup Assistant. I answer only setup and troubleshooting questions for this app, from a fixed knowledge base — no general knowledge, no guessing, no credentials.',
    steps: [
      'Ask about Supabase, connecting the app, Edge Functions, the worker, publishing, or APK builds.',
      'Off-topic questions get an honest "I can only help with CLIPVERSE setup" reply.',
      'Everything I say comes from documentation in this repository, so it matches your build.',
    ],
  },
];

const SYNONYMS: Record<string, string> = {
  db: 'database',
  supa: 'supabase',
  supabasejs: 'supabase',
  app: 'application',
  auth: 'authentication',
  perms: 'permission',
  perm: 'permission',
  err: 'error',
  apks: 'apk',
  androidapp: 'apk android',
  env: 'environment',
  cfg: 'config',
  pwd: 'password',
  signup: 'sign up',
  login: 'sign in',
};

function normalize(input: string): string {
  let text = input.toLowerCase();
  // Expand a few high-value abbreviations before stripping punctuation.
  for (const [short, full] of Object.entries(SYNONYMS)) {
    text = text.replace(new RegExp(`\\b${short}\\b`, 'g'), full);
  }
  return text
    .replace(/[^a-z0-9+#_.:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreTopic(topic: KnowledgeAnswer, query: string): number {
  let score = 0;
  const titleWords = normalize(topic.title).split(' ');
  for (const word of titleWords) {
    if (word.length > 3 && query.includes(word)) score += 1;
  }
  for (const keyword of topic.keywords) {
    const k = normalize(keyword);
    if (!k) continue;
    if (query.includes(k)) {
      // Longer, more specific phrases are much stronger signals than single words.
      const words = k.split(' ').length;
      score += words * 2 + Math.min(k.length / 12, 2);
    }
  }
  return score;
}

export interface AssistantMatch {
  answer: KnowledgeAnswer | null;
  suggestions: KnowledgeAnswer[];
}

/**
 * Only returns an answer when the question actually matches a curated topic.
 * Anything else returns `answer: null`, which the UI turns into a refusal.
 */
export function findAnswer(rawQuery: string): AssistantMatch {
  const query = normalize(rawQuery);
  if (!query) return { answer: null, suggestions: defaultSuggestions() };

  const ranked = KNOWLEDGE
    .map(topic => ({ topic, score: scoreTopic(topic, query) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  // A single generic word overlap is not enough to claim an answer.
  if (!best || best.score < 2) {
    return { answer: null, suggestions: ranked.slice(0, 3).map(r => r.topic) };
  }

  const suggestions = ranked
    .slice(1, 4)
    .filter(r => r.score > 0 && r.topic.id !== best.topic.id)
    .map(r => r.topic);

  return { answer: best.topic, suggestions };
}

export function defaultSuggestions(): KnowledgeAnswer[] {
  return ['create-supabase-project', 'get-api-credentials', 'build-apk']
    .map(id => KNOWLEDGE.find(topic => topic.id === id))
    .filter((topic): topic is KnowledgeAnswer => Boolean(topic));
}

export function isGreeting(rawQuery: string): boolean {
  const query = normalize(rawQuery);
  return /^(hi|hello|hey|yo|help|start|good (morning|afternoon|evening))\b/.test(query);
}
