-- ═══════════════════════════════════════════
-- Pradeshta: Civic Issue Reporting Platform
-- Migration: 0001_init.sql
-- ═══════════════════════════════════════════

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ═══════════════════════════════════════════
-- TABLES
-- ═══════════════════════════════════════════

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen','officer','dept_admin','admin')),
  name TEXT,
  avatar_url TEXT,
  points INT NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'en',
  department_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  categories TEXT[] NOT NULL DEFAULT '{}',
  center GEOGRAPHY(Point, 4326),
  radius_m INT NOT NULL DEFAULT 10000,
  contact_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ADD CONSTRAINT fk_profiles_department
  FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE SET NULL;

CREATE TABLE public.category_sla (
  category TEXT PRIMARY KEY,
  sla_hours INT NOT NULL DEFAULT 72
);

CREATE TABLE public.issues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  category TEXT,
  severity INT NOT NULL DEFAULT 3 CHECK (severity BETWEEN 1 AND 5),
  description TEXT NOT NULL,
  photo_url TEXT,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  address TEXT,
  status TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('reported','assigned','in_progress','pending_verification','resolved','reopened')),
  upvotes INT NOT NULL DEFAULT 0,
  downvotes INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,
  escalated_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  verify_deadline TIMESTAMPTZ,
  reopened_count INT NOT NULL DEFAULT 0,
  notified_at TIMESTAMPTZ
);

CREATE INDEX idx_issues_location ON public.issues USING GIST (location);
CREATE INDEX idx_issues_status ON public.issues (status);
CREATE INDEX idx_issues_reporter ON public.issues (reporter_id);
CREATE INDEX idx_issues_department ON public.issues (department_id);

CREATE TABLE public.votes (
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  value INT NOT NULL CHECK (value IN (-1, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE TABLE public.confirmations (
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fixed BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE TABLE public.status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  after_photo_url TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_status_history_issue ON public.status_history (issue_id);

CREATE TABLE public.badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  points_required INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_badges (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE public.app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO public.app_config (key, value) VALUES
  ('spam_max', '3'),
  ('spam_radius_m', '50'),
  ('spam_window_hours', '24'),
  ('confirm_threshold', '3'),
  ('dispute_threshold', '2'),
  ('verify_window_hours', '72'),
  ('duplicate_radius_m', '30'),
  ('reopen_window_days', '14');

CREATE TABLE public.system_state (
  key TEXT PRIMARY KEY,
  last_sweep_at TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01'::timestamptz
);

INSERT INTO public.system_state (key, last_sweep_at) VALUES ('sweep', '1970-01-01');

-- ═══════════════════════════════════════════
-- TRIGGERS
-- ═══════════════════════════════════════════

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'User'),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Vote counter trigger
CREATE OR REPLACE FUNCTION public.update_vote_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.value = 1 THEN
      UPDATE public.issues SET upvotes = upvotes + 1 WHERE id = NEW.issue_id;
    ELSE
      UPDATE public.issues SET downvotes = downvotes + 1 WHERE id = NEW.issue_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.value = 1 THEN
      UPDATE public.issues SET upvotes = upvotes - 1 WHERE id = OLD.issue_id;
    ELSE
      UPDATE public.issues SET downvotes = downvotes - 1 WHERE id = OLD.issue_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.value = 1 AND NEW.value = -1 THEN
      UPDATE public.issues SET upvotes = upvotes - 1, downvotes = downvotes + 1 WHERE id = NEW.issue_id;
    ELSIF OLD.value = -1 AND NEW.value = 1 THEN
      UPDATE public.issues SET upvotes = upvotes + 1, downvotes = downvotes - 1 WHERE id = NEW.issue_id;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_vote_change
  AFTER INSERT OR UPDATE OR DELETE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.update_vote_counts();

-- ═══════════════════════════════════════════
-- VIEWS
-- ═══════════════════════════════════════════

CREATE OR REPLACE VIEW public.issues_ranked AS
SELECT
  i.*,
  (
    (i.severity * 10) +
    ((i.upvotes - i.downvotes) * 2) +
    (EXTRACT(EPOCH FROM (now() - i.created_at)) / 3600)::int +
    CASE WHEN i.due_at IS NOT NULL AND now() > i.due_at THEN 50 ELSE 0 END
  ) AS priority_score,
  CASE WHEN i.due_at IS NOT NULL AND now() > i.due_at THEN true ELSE false END AS is_overdue,
  CASE
    WHEN i.status = 'pending_verification' AND i.verify_deadline IS NOT NULL AND now() > i.verify_deadline
    THEN true ELSE false
  END AS verification_expired
FROM public.issues i;

-- ═══════════════════════════════════════════
-- FUNCTIONS
-- ═══════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.check_spam(
  p_user_id UUID,
  p_location GEOGRAPHY,
  p_radius_m INT DEFAULT 50,
  p_window_hours INT DEFAULT 24,
  p_max INT DEFAULT 3
)
RETURNS BOOLEAN AS $$
  SELECT COUNT(*) >= p_max
  FROM public.issues
  WHERE reporter_id = p_user_id
    AND created_at > now() - (p_window_hours || ' hours')::interval
    AND ST_DWithin(location, p_location, p_radius_m);
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.find_duplicate(
  p_category TEXT,
  p_location GEOGRAPHY,
  p_radius_m INT DEFAULT 30
)
RETURNS UUID AS $$
  SELECT id FROM public.issues
  WHERE category = p_category
    AND status NOT IN ('resolved')
    AND ST_DWithin(location, p_location, p_radius_m)
  ORDER BY created_at DESC
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.find_reopenable(
  p_category TEXT,
  p_location GEOGRAPHY,
  p_radius_m INT DEFAULT 30,
  p_reopen_window_days INT DEFAULT 14
)
RETURNS UUID AS $$
  SELECT id FROM public.issues
  WHERE category = p_category
    AND status = 'resolved'
    AND resolved_at > now() - (p_reopen_window_days || ' days')::interval
    AND ST_DWithin(location, p_location, p_radius_m)
  ORDER BY resolved_at DESC
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.route_to_department(
  p_category TEXT,
  p_location GEOGRAPHY
)
RETURNS UUID AS $$
  SELECT id FROM public.departments
  WHERE p_category = ANY(categories)
    AND ST_DWithin(center, p_location, radius_m)
  ORDER BY ST_Distance(center, p_location)
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.refresh_issue(p_issue_id UUID)
RETURNS void AS $$
DECLARE
  v_issue RECORD;
  v_confirm_threshold INT;
  v_dispute_threshold INT;
BEGIN
  SELECT * INTO v_issue FROM public.issues WHERE id = p_issue_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT value::int INTO v_confirm_threshold FROM public.app_config WHERE key = 'confirm_threshold';
  SELECT value::int INTO v_dispute_threshold FROM public.app_config WHERE key = 'dispute_threshold';

  -- Auto-resolve: verification window expired with no disputes
  IF v_issue.status = 'pending_verification'
     AND v_issue.verify_deadline IS NOT NULL
     AND now() > v_issue.verify_deadline THEN
    IF (SELECT COUNT(*) FROM public.confirmations WHERE issue_id = p_issue_id AND NOT fixed) < v_dispute_threshold THEN
      UPDATE public.issues SET status = 'resolved', resolved_at = now() WHERE id = p_issue_id;
      INSERT INTO public.status_history (issue_id, status, note, changed_by)
      VALUES (p_issue_id, 'resolved', 'Auto-resolved: verification window expired with insufficient disputes', NULL);
    END IF;
  END IF;

  -- Check confirmation threshold
  IF v_issue.status = 'pending_verification' THEN
    IF (SELECT COUNT(*) FROM public.confirmations WHERE issue_id = p_issue_id AND fixed) >= v_confirm_threshold THEN
      UPDATE public.issues SET status = 'resolved', resolved_at = now() WHERE id = p_issue_id;
      INSERT INTO public.status_history (issue_id, status, note, changed_by)
      VALUES (p_issue_id, 'resolved', 'Resolved: enough citizens confirmed fix', NULL);
    ELSIF (SELECT COUNT(*) FROM public.confirmations WHERE issue_id = p_issue_id AND NOT fixed) >= v_dispute_threshold THEN
      UPDATE public.issues SET status = 'reopened', reopened_count = v_issue.reopened_count + 1 WHERE id = p_issue_id;
      INSERT INTO public.status_history (issue_id, status, note, changed_by)
      VALUES (p_issue_id, 'reopened', 'Reopened: citizens disputed the fix', NULL);
    END IF;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.run_sweep(p_limit INT DEFAULT 50)
RETURNS INT AS $$
DECLARE
  v_count INT := 0;
  v_issue RECORD;
  v_confirm_threshold INT;
  v_dispute_threshold INT;
BEGIN
  SELECT value::int INTO v_confirm_threshold FROM public.app_config WHERE key = 'confirm_threshold';
  SELECT value::int INTO v_dispute_threshold FROM public.app_config WHERE key = 'dispute_threshold';

  FOR v_issue IN
    SELECT * FROM public.issues
    WHERE (
      (due_at IS NOT NULL AND now() > due_at AND escalated_at IS NULL)
      OR
      (status = 'pending_verification' AND verify_deadline IS NOT NULL AND now() > verify_deadline)
    )
    ORDER BY created_at ASC
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  LOOP
    -- SLA escalation
    IF v_issue.due_at IS NOT NULL AND now() > v_issue.due_at AND v_issue.escalated_at IS NULL THEN
      UPDATE public.issues SET escalated_at = now() WHERE id = v_issue.id;
      -- TODO: Queue escalation email notification via /api/notify
      v_count := v_count + 1;
    END IF;

    -- Auto-resolve expired verifications
    IF v_issue.status = 'pending_verification'
       AND v_issue.verify_deadline IS NOT NULL
       AND now() > v_issue.verify_deadline THEN
      IF (SELECT COUNT(*) FROM public.confirmations WHERE issue_id = v_issue.id AND NOT fixed) < v_dispute_threshold THEN
        UPDATE public.issues SET status = 'resolved', resolved_at = now() WHERE id = v_issue.id;
        INSERT INTO public.status_history (issue_id, status, note, changed_by)
        VALUES (v_issue.id, 'resolved', 'Auto-resolved by sweep: verification window expired', NULL);
        v_count := v_count + 1;
      END IF;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ═══════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ═══════════════════════════════════════════

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_sla ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_state ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Public read profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- departments
CREATE POLICY "Public read departments" ON public.departments FOR SELECT USING (true);
CREATE POLICY "Admins manage departments" ON public.departments FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- category_sla
CREATE POLICY "Public read sla" ON public.category_sla FOR SELECT USING (true);
CREATE POLICY "Admins manage sla" ON public.category_sla FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- issues
CREATE POLICY "Public read issues" ON public.issues FOR SELECT USING (true);
CREATE POLICY "Auth users create issues" ON public.issues FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- votes
CREATE POLICY "Public read votes" ON public.votes FOR SELECT USING (true);
CREATE POLICY "Auth users vote" ON public.votes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own votes" ON public.votes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own votes" ON public.votes FOR DELETE USING (auth.uid() = user_id);

-- confirmations
CREATE POLICY "Public read confirmations" ON public.confirmations FOR SELECT USING (true);
CREATE POLICY "Auth users confirm" ON public.confirmations FOR INSERT WITH CHECK (auth.uid() = user_id);

-- status_history
CREATE POLICY "Public read history" ON public.status_history FOR SELECT USING (true);

-- badges
CREATE POLICY "Public read badges" ON public.badges FOR SELECT USING (true);

-- user_badges
CREATE POLICY "Public read user badges" ON public.user_badges FOR SELECT USING (true);

-- app_config
CREATE POLICY "Public read config" ON public.app_config FOR SELECT USING (true);
CREATE POLICY "Admins manage config" ON public.app_config FOR ALL
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- system_state (accessed via service role key in API routes)
CREATE POLICY "Service role system_state" ON public.system_state FOR ALL USING (true);

-- ═══════════════════════════════════════════
-- STORAGE NOTE
-- ═══════════════════════════════════════════
-- Create bucket 'issue-photos' in Supabase Dashboard:
--   Public: true, Max file size: 5MB, Allowed MIME: image/*
--   RLS: authenticated upload, public read