-- ============================================================================
-- CLIPVERSE — Initial PostgreSQL / Supabase Schema, RBAC & RLS Migration
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Profiles & Role-Based Access Control (super_admin | creator)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('super_admin', 'creator')),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Security helper: check if current authenticated user is an active super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'super_admin'
      AND is_active = TRUE
  );
$$;

-- Security helper: check if current authenticated user is active
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
  );
$$;

-- First-admin initialization trigger:
-- Very first user created becomes super_admin; all subsequent users default to creator.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count INTEGER;
  assigned_role TEXT;
BEGIN
  SELECT COUNT(*) INTO user_count FROM public.profiles;
  IF user_count = 0 THEN
    assigned_role := 'super_admin';
  ELSE
    assigned_role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'creator');
    IF assigned_role NOT IN ('super_admin', 'creator') THEN
      assigned_role := 'creator';
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, display_name, role, invited_by)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    assigned_role,
    NULLIF(NEW.raw_user_meta_data->>'invited_by', '')::UUID
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-super-admins from escalating their own role or reactivating themselves
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.is_super_admin()
     AND current_setting('role', TRUE) <> 'service_role' THEN
    RAISE EXCEPTION 'Only Super Admin can change user roles or account status';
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
-- 2. User Settings & Device Tokens (Android Push Notifications)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notify_clip_generated BOOLEAN NOT NULL DEFAULT TRUE,
  notify_clip_published BOOLEAN NOT NULL DEFAULT TRUE,
  notify_viral_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  notify_failures BOOLEAN NOT NULL DEFAULT TRUE,
  notify_daily_summary BOOLEAN NOT NULL DEFAULT FALSE,
  auto_publish BOOLEAN NOT NULL DEFAULT FALSE,
  quality_threshold NUMERIC(3,1) NOT NULL DEFAULT 7.0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.device_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  fcm_token TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, fcm_token)
);

-- ----------------------------------------------------------------------------
-- 3. Video Sources & Discovery Tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.video_sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('youtube_channel', 'twitch_channel', 'direct_url')),
  category TEXT DEFAULT 'gaming',
  keywords TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  auto_discover BOOLEAN NOT NULL DEFAULT TRUE,
  discovery_frequency_hours INTEGER NOT NULL DEFAULT 6 CHECK (discovery_frequency_hours >= 1),
  last_discovered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.discovered_videos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_id UUID NOT NULL REFERENCES public.video_sources(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  external_video_id TEXT NOT NULL,
  url TEXT NOT NULL,
  title TEXT,
  duration_seconds INTEGER,
  category TEXT,
  permission_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_processed BOOLEAN NOT NULL DEFAULT FALSE,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, external_video_id)
);

-- ----------------------------------------------------------------------------
-- 4. Modular Clipping Engines Registry
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clipping_engines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  api_status TEXT NOT NULL CHECK (api_status IN ('available', 'manual_only', 'unverified')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  jobs_completed INTEGER NOT NULL DEFAULT 0,
  failures_count INTEGER NOT NULL DEFAULT 0,
  quota_used INTEGER NOT NULL DEFAULT 0,
  quota_limit INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.clipping_engines (id, name, provider, api_status, is_enabled, is_primary, is_fallback, quota_limit)
VALUES
  ('clipverse_native', 'CLIPVERSE Native Engine (FFmpeg + GPT-4o + Whisper)', 'Built-in Cloud Worker', 'available', TRUE, TRUE, FALSE, 1000),
  ('openshorts', 'OpenShorts', 'OpenShorts', 'manual_only', FALSE, FALSE, FALSE, 0),
  ('clipsdk', 'ClipSDK', 'ClipSDK', 'unverified', FALSE, FALSE, FALSE, 0),
  ('cutawan', 'Cutawan', 'Cutawan', 'unverified', FALSE, FALSE, FALSE, 0),
  ('supoclip', 'SupoClip', 'SupoClip', 'unverified', FALSE, FALSE, FALSE, 0)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Processing Jobs & Generated Clips
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.processing_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_id UUID REFERENCES public.video_sources(id) ON DELETE SET NULL,
  source_video_url TEXT NOT NULL,
  source_title TEXT,
  engine TEXT NOT NULL DEFAULT 'clipverse_native',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  clips_generated INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  locked_by TEXT,
  locked_at TIMESTAMPTZ,
  idempotency_key TEXT UNIQUE,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processing_jobs_status ON public.processing_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_owner ON public.processing_jobs(owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.clips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES public.processing_jobs(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  storage_url TEXT NOT NULL,
  thumbnail_url TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  hook_score NUMERIC(4,2) NOT NULL DEFAULT 0,
  virality_score NUMERIC(4,2) NOT NULL DEFAULT 0,
  has_captions BOOLEAN NOT NULL DEFAULT TRUE,
  aspect_ratio TEXT NOT NULL DEFAULT '9:16',
  resolution TEXT NOT NULL DEFAULT '1080x1920',
  file_size_bytes BIGINT,
  content_hash TEXT,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'publishing', 'published', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clips_owner_status ON public.clips(owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_clips_content_hash ON public.clips(content_hash);

-- ----------------------------------------------------------------------------
-- 6. Social Accounts, Publishing Queue & Analytics
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.social_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube_shorts', 'tiktok', 'instagram_reels', 'facebook_reels')),
  account_name TEXT NOT NULL,
  account_id TEXT NOT NULL,
  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  permissions_granted TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, platform, account_id)
);

CREATE TABLE IF NOT EXISTS public.publishing_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clip_id UUID NOT NULL REFERENCES public.clips(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube_shorts', 'tiktok', 'instagram_reels', 'facebook_reels')),
  social_account_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'publishing', 'published', 'failed')),
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  platform_post_id TEXT,
  caption TEXT,
  hashtags TEXT[] DEFAULT '{}',
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publishing_jobs_status ON public.publishing_jobs(status, scheduled_at);

CREATE TABLE IF NOT EXISTS public.clip_analytics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  clip_id UUID NOT NULL REFERENCES public.clips(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  likes BIGINT NOT NULL DEFAULT 0,
  comments BIGINT NOT NULL DEFAULT 0,
  shares BIGINT NOT NULL DEFAULT 0,
  watch_time_seconds BIGINT NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. Notifications, Encrypted Credentials Vault, Audit Logs & System Status
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);

-- Strictly backend-only encrypted credential vault (accessed via Edge Functions service_role)
CREATE TABLE IF NOT EXISTS public.service_credentials (
  key_name TEXT PRIMARY KEY,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  encrypted_value TEXT NOT NULL,
  masked_preview TEXT NOT NULL,
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  last_tested_at TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_table TEXT,
  target_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.worker_heartbeats (
  worker_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'online',
  active_jobs INTEGER NOT NULL DEFAULT 0,
  cpu_percent NUMERIC(5,2),
  memory_mb INTEGER,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.system_config (key, value) VALUES
  ('spending_limit_usd_monthly', '{"limit": 25, "warn_at": 20}'::jsonb),
  ('max_concurrent_jobs', '{"max": 3}'::jsonb),
  ('retention_days', '{"temp_source_days": 7, "clips_days": 90}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovered_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clipping_engines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publishing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clip_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_heartbeats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_super_admin());
CREATE POLICY "profiles_update" ON public.profiles FOR UPDATE
  USING ((auth.uid() = id AND public.is_active_user()) OR public.is_super_admin());

-- User settings & device tokens
CREATE POLICY "user_settings_all" ON public.user_settings FOR ALL
  USING (auth.uid() = user_id AND public.is_active_user())
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

CREATE POLICY "device_tokens_all" ON public.device_tokens FOR ALL
  USING (auth.uid() = user_id AND public.is_active_user())
  WITH CHECK (auth.uid() = user_id AND public.is_active_user());

-- Video sources
CREATE POLICY "video_sources_all" ON public.video_sources FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Discovered videos
CREATE POLICY "discovered_videos_all" ON public.discovered_videos FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Clipping engines (read by active users, write by super_admin only)
CREATE POLICY "clipping_engines_select" ON public.clipping_engines FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "clipping_engines_admin" ON public.clipping_engines FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Processing jobs
CREATE POLICY "processing_jobs_all" ON public.processing_jobs FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Clips
CREATE POLICY "clips_all" ON public.clips FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Social accounts (creator manages own; super_admin oversees)
CREATE POLICY "social_accounts_all" ON public.social_accounts FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Publishing jobs
CREATE POLICY "publishing_jobs_all" ON public.publishing_jobs FOR ALL
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin())
  WITH CHECK ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Analytics
CREATE POLICY "clip_analytics_select" ON public.clip_analytics FOR SELECT
  USING ((auth.uid() = owner_id AND public.is_active_user()) OR public.is_super_admin());

-- Notifications
CREATE POLICY "notifications_user" ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

-- Service credentials: ZERO direct client access (Edge Functions use service_role bypassing RLS)
CREATE POLICY "service_credentials_deny_all" ON public.service_credentials FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

-- Audit logs: Super Admin read only
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs FOR SELECT
  USING (public.is_super_admin());

-- Worker heartbeats & system config
CREATE POLICY "worker_heartbeats_select" ON public.worker_heartbeats FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "system_config_select" ON public.system_config FOR SELECT
  USING (public.is_active_user());
CREATE POLICY "system_config_admin" ON public.system_config FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ============================================================================
-- 9. Storage Bucket & Policies (Private clip storage with signed URLs)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('clipverse-media', 'clipverse-media', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "media_owner_read" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'clipverse-media'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
  );

CREATE POLICY "media_owner_insert" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'clipverse-media'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_super_admin())
  );
