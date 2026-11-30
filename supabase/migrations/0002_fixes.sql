-- ═══════════════════════════════════════════
-- Pradeshta: Migration 0002_fixes.sql
-- Run in the Supabase SQL editor AFTER 0001_init.sql
-- ═══════════════════════════════════════════

-- ─── A. SECURITY FIXES ───────────────────────

-- Users could edit their own role/points through the API. Limit editable columns.
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (name, avatar_url, language) ON public.profiles TO authenticated;

-- Issues are created by /api/issues (service role). Removing this policy stops
-- clients from inserting rows with spoofed status/department/reporter.
DROP POLICY IF EXISTS "Auth users create issues" ON public.issues;

-- This policy made system_state readable/writable by everyone.
-- RLS with no policy = only the service role can touch it.
DROP POLICY IF EXISTS "Service role system_state" ON public.system_state;

-- Pin search_path on SECURITY DEFINER functions
ALTER FUNCTION public.handle_new_user() SET search_path = public, extensions;
ALTER FUNCTION public.update_vote_counts() SET search_path = public, extensions;
ALTER FUNCTION public.check_spam(uuid, geography, integer, integer, integer) SET search_path = public, extensions;
ALTER FUNCTION public.find_duplicate(text, geography, integer) SET search_path = public, extensions;
ALTER FUNCTION public.find_reopenable(text, geography, integer, integer) SET search_path = public, extensions;
ALTER FUNCTION public.route_to_department(text, geography) SET search_path = public, extensions;

-- ─── B. FIXED refresh_issue ──────────────────
-- Old version used a stale status after auto-resolving (duplicate history rows)
-- and never handled the reopen case cleanly.
CREATE OR REPLACE FUNCTION public.refresh_issue(p_issue_id UUID)
RETURNS void AS $$
DECLARE
  v_issue RECORD;
  v_confirm_threshold INT;
  v_dispute_threshold INT;
  v_fixed INT;
  v_disputed INT;
BEGIN
  SELECT * INTO v_issue FROM public.issues WHERE id = p_issue_id FOR UPDATE;
  IF NOT FOUND OR v_issue.status <> 'pending_verification' THEN
    RETURN;
  END IF;

  SELECT value::int INTO v_confirm_threshold FROM public.app_config WHERE key = 'confirm_threshold';
  SELECT value::int INTO v_dispute_threshold FROM public.app_config WHERE key = 'dispute_threshold';

  SELECT COUNT(*) FILTER (WHERE fixed), COUNT(*) FILTER (WHERE NOT fixed)
    INTO v_fixed, v_disputed
  FROM public.confirmations WHERE issue_id = p_issue_id;

  IF v_fixed >= v_confirm_threshold THEN
    UPDATE public.issues SET status = 'resolved', resolved_at = now() WHERE id = p_issue_id;
    INSERT INTO public.status_history (issue_id, status, note)
    VALUES (p_issue_id, 'resolved', 'Resolved: enough citizens confirmed the fix');

  ELSIF v_disputed >= v_dispute_threshold THEN
    UPDATE public.issues
      SET status = 'reopened', reopened_count = reopened_count + 1, verify_deadline = NULL
      WHERE id = p_issue_id;
    INSERT INTO public.status_history (issue_id, status, note)
    VALUES (p_issue_id, 'reopened', 'Reopened: citizens disputed the fix');

  ELSIF v_issue.verify_deadline IS NOT NULL AND now() > v_issue.verify_deadline THEN
    UPDATE public.issues SET status = 'resolved', resolved_at = now() WHERE id = p_issue_id;
    INSERT INTO public.status_history (issue_id, status, note)
    VALUES (p_issue_id, 'resolved', 'Auto-resolved: verification window ended without enough disputes');
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- ─── C. FIXED run_sweep ──────────────────────
-- Old version also escalated RESOLVED issues. Escalation emails are sent by the
-- API route: it emails issues where escalated_at IS NOT NULL AND notified_at IS NULL.
CREATE OR REPLACE FUNCTION public.run_sweep(p_limit INT DEFAULT 50)
RETURNS INT AS $$
DECLARE
  v_count INT := 0;
  v_escalated INT := 0;
  v_id UUID;
BEGIN
  UPDATE public.issues SET escalated_at = now()
  WHERE id IN (
    SELECT id FROM public.issues
    WHERE due_at IS NOT NULL
      AND now() > due_at
      AND escalated_at IS NULL
      AND status <> 'resolved'
    ORDER BY due_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  );
  GET DIAGNOSTICS v_escalated = ROW_COUNT;
  v_count := v_escalated;

  FOR v_id IN
    SELECT id FROM public.issues
    WHERE status = 'pending_verification'
      AND verify_deadline IS NOT NULL
      AND now() > verify_deadline
    ORDER BY verify_deadline
    LIMIT p_limit
  LOOP
    PERFORM public.refresh_issue(v_id);
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

-- Only the server (service role) may call these
REVOKE EXECUTE ON FUNCTION public.run_sweep(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refresh_issue(uuid) FROM PUBLIC, anon, authenticated;

-- ─── D. ISSUE TRIGGERS ───────────────────────
-- On insert: route to a department, set status to 'assigned', set the SLA due date.
CREATE OR REPLACE FUNCTION public.issues_before_insert()
RETURNS TRIGGER AS $$
DECLARE
  v_sla INT;
BEGIN
  IF NEW.department_id IS NULL AND NEW.category IS NOT NULL THEN
    NEW.department_id := public.route_to_department(NEW.category, NEW.location);
  END IF;

  IF NEW.department_id IS NOT NULL AND NEW.status = 'reported' THEN
    NEW.status := 'assigned';
    NEW.assigned_at := COALESCE(NEW.assigned_at, NEW.created_at);
  END IF;

  IF NEW.due_at IS NULL THEN
    SELECT sla_hours INTO v_sla FROM public.category_sla WHERE category = NEW.category;
    NEW.due_at := NEW.created_at + make_interval(hours => COALESCE(v_sla, 72));
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS issues_before_insert ON public.issues;
CREATE TRIGGER issues_before_insert
  BEFORE INSERT ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.issues_before_insert();

-- After insert: first rows of the status timeline
CREATE OR REPLACE FUNCTION public.issues_after_insert()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.status_history (issue_id, status, note, changed_by, created_at)
  VALUES (NEW.id, 'reported', 'Report submitted', NEW.reporter_id, NEW.created_at);

  IF NEW.status = 'assigned' THEN
    INSERT INTO public.status_history (issue_id, status, note, created_at)
    VALUES (NEW.id, 'assigned', 'Routed to department', NEW.created_at);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS issues_after_insert ON public.issues;
CREATE TRIGGER issues_after_insert
  AFTER INSERT ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.issues_after_insert();

-- When an issue enters pending_verification: start a fresh verification round
-- (clear old confirmations, set the deadline).
CREATE OR REPLACE FUNCTION public.issues_before_update()
RETURNS TRIGGER AS $$
DECLARE
  v_hours INT;
BEGIN
  IF NEW.status = 'pending_verification' AND OLD.status IS DISTINCT FROM 'pending_verification' THEN
    DELETE FROM public.confirmations WHERE issue_id = NEW.id;
    SELECT value::int INTO v_hours FROM public.app_config WHERE key = 'verify_window_hours';
    NEW.verify_deadline := now() + make_interval(hours => COALESCE(v_hours, 72));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS issues_before_update ON public.issues;
CREATE TRIGGER issues_before_update
  BEFORE UPDATE OF status ON public.issues
  FOR EACH ROW EXECUTE FUNCTION public.issues_before_update();

-- ─── E. VIEW: add lat/lng, stop flagging resolved issues as overdue ───
-- PostgREST returns geography columns as hex strings, so expose plain numbers.
CREATE OR REPLACE VIEW public.issues_ranked AS
SELECT
  i.*,
  (
    (i.severity * 10) +
    ((i.upvotes - i.downvotes) * 2) +
    (EXTRACT(EPOCH FROM (now() - i.created_at)) / 3600)::int +
    CASE WHEN i.due_at IS NOT NULL AND now() > i.due_at AND i.status <> 'resolved' THEN 50 ELSE 0 END
  ) AS priority_score,
  CASE WHEN i.due_at IS NOT NULL AND now() > i.due_at AND i.status <> 'resolved' THEN true ELSE false END AS is_overdue,
  CASE
    WHEN i.status = 'pending_verification' AND i.verify_deadline IS NOT NULL AND now() > i.verify_deadline
    THEN true ELSE false
  END AS verification_expired,
  ST_Y(i.location::geometry) AS lat,
  ST_X(i.location::geometry) AS lng
FROM public.issues i;

ALTER VIEW public.issues_ranked SET (security_invoker = true);

-- ─── F. STORAGE BUCKET FOR PHOTOS ────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('issue-photos', 'issue-photos', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Authenticated upload issue photos" ON storage.objects;
CREATE POLICY "Authenticated upload issue photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'issue-photos');
