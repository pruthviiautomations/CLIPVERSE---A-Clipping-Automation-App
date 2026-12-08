-- ============================================================================
-- CLIPVERSE — 0004: per-account workspace connection
-- ============================================================================
-- Why this exists
--   Users can sign in with Google, GitHub, a guest (anonymous) session, or
--   email. The Supabase project URL + anon key they connected with should
--   belong to that account instead of floating in device storage only, so:
--     - Account settings can show which workspace the account belongs to.
--     - Signing in on a second device has a server-side record to display.
--
-- Security notes
--   - The anon key is a PUBLISHABLE key by design; it is never the service key.
--   - Row Level Security keeps every row readable and writable only by its owner
--     (auth.uid()), including guest sessions.
--   - This table is never exposed to the worker or to admins; it only backs the
--     Account panel in the app.
--
-- Run this after 0003. It is idempotent and safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_connections (
  user_id     UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_url TEXT NOT NULL CHECK (length(project_url) BETWEEN 8 AND 300 AND project_url LIKE 'https://%'),
  anon_key    TEXT NOT NULL CHECK (length(anon_key) BETWEEN 20 AND 4000),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_connections_own" ON public.user_connections;
CREATE POLICY "user_connections_own" ON public.user_connections FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Friendlier profile names for OAuth and guest accounts
-- ----------------------------------------------------------------------------
-- Google/GitHub return `full_name`/`name` and `avatar_url`, while anonymous
-- sessions have no email at all. The previous version would greet an OAuth user
-- by their email prefix and a guest by a UUID. Role assignment is unchanged and
-- still ignores client-supplied metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_admin    BOOLEAN;
  v_bootstrapped BOOLEAN;
  v_bootstrap_id UUID;
  v_role         TEXT := 'creator';
  v_email        TEXT;
  v_display      TEXT;
  v_avatar       TEXT;
  v_invited_by   TEXT;
  v_meta         JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  v_email := COALESCE(NULLIF(NEW.email, ''), NEW.id::text || '@guest.local');

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') INTO v_has_admin;
  SELECT EXISTS (SELECT 1 FROM public.platform_settings WHERE key = 'bootstrap_admin') INTO v_bootstrapped;

  IF NOT v_has_admin AND NOT v_bootstrapped THEN
    -- INSERT is atomic: under concurrent signups only one caller wins the row,
    -- so exactly one user becomes the bootstrap Admin.
    INSERT INTO public.platform_settings (key, value)
    VALUES (
      'bootstrap_admin',
      jsonb_build_object('user_id', NEW.id, 'bootstrapped_at', NOW())
    )
    ON CONFLICT (key) DO NOTHING;

    SELECT (value->>'user_id')::uuid INTO v_bootstrap_id
    FROM public.platform_settings WHERE key = 'bootstrap_admin';

    IF v_bootstrap_id = NEW.id THEN
      v_role := 'admin';
    END IF;
  END IF;

  v_display := COALESCE(
    NULLIF(v_meta->>'display_name', ''),
    NULLIF(v_meta->>'full_name', ''),
    NULLIF(v_meta->>'name', ''),
    CASE WHEN NEW.email IS NULL THEN 'Guest' ELSE split_part(v_email, '@', 1) END
  );

  v_avatar := COALESCE(NULLIF(v_meta->>'avatar_url', ''), NULLIF(v_meta->>'picture', ''));

  -- Client-supplied `role` metadata is deliberately IGNORED. Privileged roles are
  -- granted only by service-role code (Edge Functions) after the row exists.
  v_invited_by := v_meta->>'invited_by';

  INSERT INTO public.profiles (id, email, display_name, role, avatar_url, invited_by)
  VALUES (
    NEW.id,
    v_email,
    v_display,
    v_role,
    v_avatar,
    CASE WHEN v_invited_by ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
         THEN v_invited_by::uuid ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Verification (optional, run manually)
-- ----------------------------------------------------------------------------
-- SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'user_connections';
-- SELECT policyname, cmd FROM pg_policies WHERE tablename = 'user_connections';
