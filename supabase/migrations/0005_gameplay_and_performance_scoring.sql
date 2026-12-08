-- CLIPVERSE — gameplay jobs and post-publish performance scoring
-- This migration is intentionally workspace-local: each customer applies it
-- to their own Supabase project.

ALTER TABLE public.processing_jobs
  ADD COLUMN IF NOT EXISTS content_mode TEXT NOT NULL DEFAULT 'general'
    CHECK (content_mode IN ('general', 'gaming')),
  ADD COLUMN IF NOT EXISTS game_title TEXT;

ALTER TABLE public.clips
  ADD COLUMN IF NOT EXISTS performance_score NUMERIC(5,2) NOT NULL DEFAULT 0
    CHECK (performance_score >= 0 AND performance_score <= 100),
  ADD COLUMN IF NOT EXISTS performance_scored_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_processing_jobs_content_mode
  ON public.processing_jobs(owner_id, content_mode, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_clip_analytics_clip_recorded
  ON public.clip_analytics(clip_id, recorded_at DESC);

-- Score formula: views (40%), engagement quality (35%), and watch-time
-- retention (25%). It is deliberately bounded to 0–100 and can be recalculated
-- whenever a platform analytics snapshot is inserted or updated.
CREATE OR REPLACE FUNCTION public.recalculate_clip_performance_score(p_clip_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_views NUMERIC := 0;
  v_likes NUMERIC := 0;
  v_comments NUMERIC := 0;
  v_shares NUMERIC := 0;
  v_watch_seconds NUMERIC := 0;
  v_duration NUMERIC := 1;
  v_score NUMERIC := 0;
BEGIN
  SELECT COALESCE(SUM(views), 0), COALESCE(SUM(likes), 0),
         COALESCE(SUM(comments), 0), COALESCE(SUM(shares), 0),
         COALESCE(SUM(watch_time_seconds), 0)
    INTO v_views, v_likes, v_comments, v_shares, v_watch_seconds
  FROM public.clip_analytics
  WHERE clip_id = p_clip_id;

  SELECT GREATEST(duration_seconds, 1) INTO v_duration
  FROM public.clips WHERE id = p_clip_id;

  v_score := LEAST(40, (LN(v_views + 1) / LN(1000001)) * 40)
    + LEAST(35, ((v_likes + (v_comments * 2) + (v_shares * 3)) / GREATEST(v_views, 1)) * 100)
    + LEAST(25, (v_watch_seconds / GREATEST(v_views * v_duration, 1)) * 25);

  UPDATE public.clips
  SET performance_score = ROUND(GREATEST(0, LEAST(100, v_score)), 2),
      performance_scored_at = NOW()
  WHERE id = p_clip_id;

  RETURN ROUND(GREATEST(0, LEAST(100, v_score)), 2);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_recalculate_clip_performance_score()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_clip_performance_score(OLD.clip_id);
    RETURN OLD;
  END IF;

  PERFORM public.recalculate_clip_performance_score(NEW.clip_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clip_analytics_score_refresh ON public.clip_analytics;
CREATE TRIGGER clip_analytics_score_refresh
  AFTER INSERT OR UPDATE OR DELETE ON public.clip_analytics
  FOR EACH ROW EXECUTE FUNCTION public.trg_recalculate_clip_performance_score();
