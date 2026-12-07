-- ============================================================================
-- CLIPVERSE — 0003: Supabase Free-plan guardrails
-- ============================================================================
-- Run this AFTER 0002_public_access_and_admin_controls.sql.
--
-- The Free plan gives 500 MB of database, 1 GB of file storage, 50 MB max
-- upload and no automatic backups. A single 1080p clip library will hit 1 GB
-- in a few dozen clips, and Supabase does not bill the overage on Free — it
-- restricts the project. So this migration makes the limits explicit instead
-- of letting the project fail in production:
--
--   1. The media bucket rejects uploads above 50 MB (Free's hard ceiling).
--   2. A quota trigger rejects an upload BEFORE the project exceeds the
--      storage allowance, with an actionable error message.
--   3. Retention settings live in platform_settings and are enforced by the
--      worker, which deletes media files but keeps the clip/analytics row.
--   4. Admin can see storage usage per user, in the same report that
--      already shows clip and platform counts.
--
-- Nothing here needs a paid feature: no pg_cron, no pg_net, no Vault, no
-- image transformations, no branching, no PITR.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Media bucket: enforce Free-plan upload ceiling
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET file_size_limit = 52428800, -- 50 MB, the Free plan maximum per file
    allowed_mime_types = ARRAY['video/mp4', 'image/jpeg', 'image/png']
WHERE id = 'clipverse-media';

-- ----------------------------------------------------------------------------
-- 2. Free-plan defaults (Admin can change them from the dashboard)
-- ----------------------------------------------------------------------------
INSERT INTO public.platform_settings (key, value) VALUES
  ('storage_budget_mb',     '950'::jsonb),
  ('per_user_storage_mb',   '250'::jsonb),
  ('clip_retention_days',   '7'::jsonb),
  ('max_clip_mb',           '40'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.setting_int(p_key TEXT, p_default INTEGER)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT (value #>> '{}')::int FROM public.platform_settings WHERE key = p_key),
    p_default
  );
$$;

REVOKE ALL ON FUNCTION public.setting_int(TEXT, INTEGER) FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 3. Clip media bookkeeping
--    storage_url is a signed URL (or a bare path on older rows), which makes
--    bulk deletion impossible. Store the object path explicitly from now on.
-- ----------------------------------------------------------------------------
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS thumbnail_storage_path TEXT;
ALTER TABLE public.clips ADD COLUMN IF NOT EXISTS media_purged_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_clips_retention
  ON public.clips (created_at)
  WHERE media_purged_at IS NULL;

-- ----------------------------------------------------------------------------
-- 4. Hard storage quota, enforced at INSERT time.
--    This has to be a trigger rather than a scheduled job: on Free, going over
--    the allowance restricts the whole project, so the write must fail first.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_storage_quota()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_size_bytes  BIGINT := COALESCE((NEW.metadata->>'size')::bigint, 0);
  v_user_id     TEXT := (storage.foldername(NEW.name))[1];
  v_budget      BIGINT := public.setting_int('storage_budget_mb', 950)::bigint * 1024 * 1024;
  v_user_budget BIGINT := public.setting_int('per_user_storage_mb', 250)::bigint * 1024 * 1024;
  v_total       BIGINT;
  v_user_total  BIGINT;
BEGIN
  IF NEW.bucket_id <> 'clipverse-media' THEN
    RETURN NEW;
  END IF;

  -- Zero-byte / unknown size uploads are allowed; they cost nothing and the
  -- bucket-level 50 MB limit still applies.
  IF v_size_bytes <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)
    INTO v_total
  FROM storage.objects
  WHERE bucket_id = 'clipverse-media';

  IF v_total + v_size_bytes > v_budget THEN
    RAISE EXCEPTION
      'CLIPVERSE storage is full (% of % MB used). Delete clips from the library or lower clip_retention_days in platform_settings.',
      round(v_total / 1048576.0), v_budget / 1048576
      USING ERRCODE = 'P0001';
  END IF;

  IF v_user_id IS NOT NULL AND v_user_id <> '' THEN
    SELECT COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)
      INTO v_user_total
    FROM storage.objects
    WHERE bucket_id = 'clipverse-media'
      AND (storage.foldername(name))[1] = v_user_id;

    IF v_user_total + v_size_bytes > v_user_budget THEN
      RAISE EXCEPTION
        'This account has used % of its % MB clip storage. Delete older clips to free space.',
        round(v_user_total / 1048576.0), v_user_budget / 1048576
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_storage_quota ON storage.objects;
CREATE TRIGGER trg_enforce_storage_quota
  BEFORE INSERT ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_storage_quota();

-- ----------------------------------------------------------------------------
-- 5. Admin storage report (aggregate bytes, no file names)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_storage_usage()
RETURNS TABLE (
  used_bytes BIGINT,
  budget_bytes BIGINT,
  object_count BIGINT,
  retention_days INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COALESCE(SUM(COALESCE((o.metadata->>'size')::bigint, 0)), 0),
    public.setting_int('storage_budget_mb', 950)::bigint * 1024 * 1024,
    COUNT(o.id),
    public.setting_int('clip_retention_days', 7)
  FROM storage.objects o
  WHERE o.bucket_id = 'clipverse-media'
  HAVING public.is_admin();
$$;

REVOKE ALL ON FUNCTION public.admin_storage_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_storage_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Per-user report gains storage_bytes. The return type changes, so the
--    function must be dropped rather than replaced.
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_user_usage();

CREATE FUNCTION public.admin_user_usage()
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
  storage_bytes BIGINT,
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
    COALESCE(s.used_bytes, 0),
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
  -- Media is stored as "<user_id>/clips/..." and "<user_id>/thumbs/...".
  LEFT JOIN (
    SELECT (storage.foldername(name))[1]::uuid AS owner_id,
           COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0) AS used_bytes
    FROM storage.objects
    WHERE bucket_id = 'clipverse-media'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    GROUP BY 1
  ) s ON s.owner_id = p.id
  WHERE public.is_admin()
  ORDER BY COALESCE(c.clips_total, 0) DESC, p.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.admin_user_usage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_user_usage() TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Database-side housekeeping for the 500 MB quota.
--    Deletes only low-value history; clips, jobs and analytics are untouched.
--    Called by the worker (service role), so it needs no pg_cron.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.housekeeping()
RETURNS TABLE (notifications_deleted BIGINT, audit_entries_deleted BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  DELETE FROM public.notifications WHERE created_at < NOW() - INTERVAL '30 days';
  GET DIAGNOSTICS notifications_deleted = ROW_COUNT;

  DELETE FROM public.audit_logs WHERE created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS audit_entries_deleted = ROW_COUNT;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.housekeeping() FROM PUBLIC;
