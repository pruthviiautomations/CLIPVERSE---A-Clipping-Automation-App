-- ============================================================================
-- CLIPVERSE — 0002: Public signup, hardened role assignment, admin revocation
--                  and per-user usage analytics
-- ============================================================================
-- Run this AFTER 0001_initial_schema.sql.
--
-- Why this migration exists:
--   1. CLIPVERSE is now publicly available (open signup), so the previous
--      `handle_new_user()` trigger became a privilege-escalation hole: it read
--      `raw_user_meta_data->>'role'` from a value the CLIENT controls, meaning
--      anyone could POST {"data":{"role":"super_admin"}} to /auth/v1/signup and
--      self-promote. Role assignment is now server-side only.
--   2. The old "first profile becomes super_admin" rule re-armed itself after
--      the profiles table was emptied (delete every user -> next registrant is
--      admin). A one-shot `bootstrap_admin` marker now makes it happen once.
--   3. Super Admin needs to revoke access at any time and see per-user usage.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Platform settings: one-shot bootstrap bookkeeping (Super Admin only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_settings_admin" ON public.platform_settings;
CREATE POLICY "platform_settings_admin" ON public.platform_settings FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 2. Suspension audit columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

-- ----------------------------------------------------------------------------
-- 3. Hardened user provisioning (server-side role assignment only)
-- ----------------------------------------------------------------------------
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
  v_invited_by   TEXT;
BEGIN
  v_email := COALESCE(NEW.email, NEW.id::text || '@unknown.local');

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'super_admin') INTO v_has_admin;
  SELECT EXISTS (SELECT 1 FROM public.platform_settings WHERE key = 'bootstrap_admin') INTO v_bootstrapped;

  IF NOT v_has_admin AND NOT v_bootstrapped THEN
    -- INSERT is atomic: under concurrent signups only one caller wins the row,
    -- so exactly one user becomes the bootstrap Super Admin.
    INSERT INTO public.platform_settings (key, value)
    VALUES (
      'bootstrap_admin',
      jsonb_build_object('user_id', NEW.id, 'email', v_email, 'granted_at', now())
    )
    ON CONFLICT (key) DO NOTHING;

    SELECT (value->>'user_id')::uuid INTO v_bootstrap_id
    FROM public.platform_settings WHERE key = 'bootstrap_admin';

    IF v_bootstrap_id = NEW.id THEN
      v_role := 'super_admin';
    END IF;
  END IF;

  -- Client-supplied `role` metadata is deliberately IGNORED. Privileged roles are
  -- granted only by service-role code (Edge Functions) after the row exists.
  v_invited_by := NEW.raw_user_meta_data->>'invited_by';

  INSERT INTO public.profiles (id, email, display_name, role, invited_by)
  VALUES (
    NEW.id,
    v_email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), split_part(v_email, '@', 1)),
    v_role,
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
-- 4. Guard rails: only Super Admin (or service role) may change role/status,
--    the last active Super Admin cannot be removed, and changes are audited.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_service_role BOOLEAN := COALESCE(current_setting('role', TRUE), '') = 'service_role';
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF NOT (public.is_super_admin() OR v_is_service_role) THEN
      RAISE EXCEPTION 'Only Super Admin can change user roles or account status';
    END IF;

    -- Never allow the platform to be locked out of its own administration.
    IF (OLD.role = 'super_admin' AND OLD.is_active)
       AND (NEW.role <> 'super_admin' OR NEW.is_active = FALSE) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id <> OLD.id AND role = 'super_admin' AND is_active
      ) THEN
        RAISE EXCEPTION 'Cannot deactivate or demote the last active Super Admin';
      END IF;
    END IF;

    -- Access revocation metadata stays consistent with is_active.
    IF NEW.is_active = FALSE AND OLD.is_active = TRUE THEN
      NEW.suspended_at := COALESCE(NEW.suspended_at, NOW());
    ELSIF NEW.is_active = TRUE AND OLD.is_active = FALSE THEN
      NEW.suspended_at := NULL;
      NEW.suspended_reason := NULL;
    END IF;

    INSERT INTO public.audit_logs (actor_id, action, target_table, target_id, metadata)
    VALUES (
      auth.uid(),
      CASE WHEN NEW.is_active = FALSE AND OLD.is_active = TRUE THEN 'user.suspended'
           WHEN NEW.is_active = TRUE AND OLD.is_active = FALSE THEN 'user.reactivated'
           WHEN NEW.role IS DISTINCT FROM OLD.role THEN 'user.role_changed'
           ELSE 'user.updated' END,
      'profiles',
      NEW.id::text,
      jsonb_build_object(
        'from_role', OLD.role, 'to_role', NEW.role,
        'from_active', OLD.is_active, 'to_active', NEW.is_active
      )
    );
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ----------------------------------------------------------------------------
-- 5. Revoked users must lose EVERYTHING, not just the owner-scoped tables.
--    (notifications and storage previously ignored is_active)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "notifications_user" ON public.notifications;
CREATE POLICY "notifications_user" ON public.notifications FOR SELECT
  USING (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS "notifications_update" ON public.notifications;
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id AND public.is_active_user());

DROP POLICY IF EXISTS "media_owner_read" ON storage.objects;
CREATE POLICY "media_owner_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clipverse-media'
    AND (
      (auth.uid()::text = (storage.foldername(name))[1] AND public.is_active_user())
      OR public.is_super_admin()
    )
  );

DROP POLICY IF EXISTS "media_owner_insert" ON storage.objects;
CREATE POLICY "media_owner_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'clipverse-media'
    AND (
      (auth.uid()::text = (storage.foldername(name))[1] AND public.is_active_user())
      OR public.is_super_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Super Admin usage reporting.
--    Returns aggregate counts only: total clips generated, jobs, published
--    clips, and a per-PLATFORM breakdown. Social account identities, handles,
--    and tokens are never exposed by this function.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_user_usage()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  role TEXT,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ,
  jobs_total BIGINT,
  jobs_completed BIGINT,
  jobs_failed BIGINT,
  clips_total BIGINT,
  published_total BIGINT,
  youtube_shorts BIGINT,
  tiktok BIGINT,
  instagram_reels BIGINT,
  facebook_reels BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    p.id,
    p.email,
    p.display_name,
    p.role,
    p.is_active,
    p.created_at,
    u.last_sign_in_at,
    COALESCE(j.jobs_total, 0),
    COALESCE(j.jobs_completed, 0),
    COALESCE(j.jobs_failed, 0),
    COALESCE(c.clips_total, 0),
    COALESCE(pub.published_total, 0),
    COALESCE(pub.youtube_shorts, 0),
    COALESCE(pub.tiktok, 0),
    COALESCE(pub.instagram_reels, 0),
    COALESCE(pub.facebook_reels, 0)
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) AS jobs_total,
           COUNT(*) FILTER (WHERE status = 'completed') AS jobs_completed,
           COUNT(*) FILTER (WHERE status = 'failed') AS jobs_failed
    FROM public.processing_jobs
    GROUP BY owner_id
  ) j ON j.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id, COUNT(*) AS clips_total
    FROM public.clips
    GROUP BY owner_id
  ) c ON c.owner_id = p.id
  LEFT JOIN (
    SELECT owner_id,
           COUNT(*) FILTER (WHERE status = 'published') AS published_total,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'youtube_shorts') AS youtube_shorts,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'tiktok') AS tiktok,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'instagram_reels') AS instagram_reels,
           COUNT(*) FILTER (WHERE status = 'published' AND platform = 'facebook_reels') AS facebook_reels
    FROM public.publishing_jobs
    GROUP BY owner_id
  ) pub ON pub.owner_id = p.id
  -- Defense in depth: the caller must be an active Super Admin, even if a
  -- future RPC grant is loosened by mistake.
  WHERE public.is_super_admin()
  ORDER BY COALESCE(c.clips_total, 0) DESC, p.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.admin_user_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_user_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Platform-wide totals for the Super Admin dashboard (single round trip)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_platform_totals()
RETURNS TABLE (
  total_users BIGINT,
  active_users BIGINT,
  total_clips BIGINT,
  total_published BIGINT,
  youtube_shorts BIGINT,
  tiktok BIGINT,
  instagram_reels BIGINT,
  facebook_reels BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.profiles),
    (SELECT COUNT(*) FROM public.profiles WHERE is_active),
    (SELECT COUNT(*) FROM public.clips),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'youtube_shorts'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'tiktok'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'instagram_reels'),
    (SELECT COUNT(*) FROM public.publishing_jobs WHERE status = 'published' AND platform = 'facebook_reels')
  WHERE public.is_super_admin();
$$;

REVOKE ALL ON FUNCTION public.admin_platform_totals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_platform_totals() TO authenticated;
