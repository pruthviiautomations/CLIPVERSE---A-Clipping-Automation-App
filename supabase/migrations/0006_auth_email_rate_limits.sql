-- ============================================================================
-- CLIPVERSE — Auth Email Rate Limiting Migration
-- ============================================================================
-- Creates the auth_email_rate_limits table and an atomic increment/check
-- function to enforce 10 requests per recipient per rolling 24-hour period
-- for authentication emails (password_reset, email_confirmation,
-- email_confirmation_resend).
--
-- Safe to run once per customer-owned Supabase project. Idempotent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Rate-limit table (no raw email addresses stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.auth_email_rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_hash TEXT NOT NULL,
  email_type TEXT NOT NULL CHECK (email_type IN (
    'password_reset',
    'email_confirmation',
    'email_confirmation_resend'
  )),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  window_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  request_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast lookups by recipient + type, and expiry cleanup
CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_recipient_type
  ON public.auth_email_rate_limits(recipient_hash, email_type);
CREATE INDEX IF NOT EXISTS idx_auth_email_rate_limits_expires_at
  ON public.auth_email_rate_limits(window_expires_at);

-- ----------------------------------------------------------------------------
-- 2. Enable Row Level Security
-- ----------------------------------------------------------------------------
ALTER TABLE public.auth_email_rate_limits ENABLE ROW LEVEL SECURITY;

-- Normal users (authenticated or anonymous) cannot read or change any rows.
-- Only the service_role / Edge Function can access this table.
CREATE POLICY "auth_email_rate_limits_deny_all" ON public.auth_email_rate_limits
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

-- ----------------------------------------------------------------------------
-- 3. Atomic increment / check function
--
-- Called by the auth-email-guard Edge Function (running as service_role).
-- Increments the counter atomically within a rolling 24-hour window.
-- Returns:
--   allowed (boolean) — true if under the 10-request limit
--   request_count (integer) — current count after increment
--   remaining (integer) — requests left in the window
--   retry_after_seconds (integer) — seconds until the window resets (0 if allowed)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_email_rate_limit_check_and_increment(
  p_recipient_hash TEXT,
  p_email_type TEXT
)
RETURNS TABLE (
  allowed BOOLEAN,
  request_count INTEGER,
  remaining INTEGER,
  retry_after_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_started_at TIMESTAMPTZ;
  v_window_expires_at TIMESTAMPTZ;
  v_request_count INTEGER;
  v_limit INTEGER := 10;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  -- Look for an existing window for this recipient + email type
  SELECT window_started_at, window_expires_at, request_count
  INTO v_window_started_at, v_window_expires_at, v_request_count
  FROM public.auth_email_rate_limits
  WHERE recipient_hash = p_recipient_hash
    AND email_type = p_email_type
    AND window_expires_at > v_now
  ORDER BY window_expires_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    -- No active window: create a new one
    INSERT INTO public.auth_email_rate_limits (
      recipient_hash,
      email_type,
      window_started_at,
      window_expires_at,
      request_count,
      created_at,
      updated_at
    ) VALUES (
      p_recipient_hash,
      p_email_type,
      v_now,
      v_now + INTERVAL '24 hours',
      1,
      v_now,
      v_now
    )
    RETURNING request_count INTO v_request_count;

    RETURN QUERY SELECT
      TRUE::BOOLEAN AS allowed,
      1 AS request_count,
      (v_limit - 1) AS remaining,
      0 AS retry_after_seconds;
  ELSE
    -- Active window exists: check if limit reached
    IF v_request_count >= v_limit THEN
      RETURN QUERY SELECT
        FALSE::BOOLEAN AS allowed,
        v_request_count AS request_count,
        0 AS remaining,
        GREATEST(0, EXTRACT(EPOCH FROM (v_window_expires_at - v_now)))::INTEGER AS retry_after_seconds;
    END IF;

    -- Increment atomically
    UPDATE public.auth_email_rate_limits
    SET request_count = request_count + 1,
        updated_at = v_now
    WHERE recipient_hash = p_recipient_hash
      AND email_type = p_email_type
      AND window_expires_at > v_now
    RETURNING request_count INTO v_request_count;

    RETURN QUERY SELECT
      TRUE::BOOLEAN AS allowed,
      v_request_count AS request_count,
      (v_limit - v_request_count) AS remaining,
      0 AS retry_after_seconds;
  END IF;
END;
$$;

-- Restrict function execution to service_role only (Edge Functions)
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM authenticated;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_email_rate_limit_check_and_increment(TEXT, TEXT) TO service_role;

-- ----------------------------------------------------------------------------
-- 4. Cleanup helper (optional, for housekeeping)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_email_rate_limit_cleanup_expired()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.auth_email_rate_limits
  WHERE window_expires_at <= NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM authenticated;
REVOKE ALL ON FUNCTION public.auth_email_rate_limit_cleanup_expired() FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_email_rate_limit_cleanup_expired() TO service_role;