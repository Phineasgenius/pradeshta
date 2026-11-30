-- ══════════════════════════════════════════════════════════════
-- PRADESHTA: COMPLETE ALL-IN-ONE SETUP & VERIFICATION SCRIPT
-- Paste and Run this in: Supabase Dashboard > SQL Editor
-- This script is IDEMPOTENT (safe to run on new or existing DBs)
-- ══════════════════════════════════════════════════════════════

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 2. DEPARTMENTS TABLE
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  categories TEXT[] NOT NULL DEFAULT '{}',
  center GEOGRAPHY(Point, 4326),
  radius_m INT NOT NULL DEFAULT 15000,
  contact_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen','officer','dept_admin','admin')),
  name TEXT,
  avatar_url TEXT,
  points INT NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'en',
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  badge_id TEXT,
  designation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure all columns exist in profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS badge_id TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT,
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

-- 4. CATEGORY SLA
CREATE TABLE IF NOT EXISTS public.category_sla (
  category TEXT PRIMARY KEY,
  sla_hours INT NOT NULL DEFAULT 72
);

-- 5. ISSUES TABLE
CREATE TABLE IF NOT EXISTS public.issues (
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
  notified_at TIMESTAMPTZ,
  expected_timeframe TEXT DEFAULT '3d',
  secondary_department_ids UUID[] DEFAULT '{}'
);

-- Ensure all columns exist in issues
ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS expected_timeframe TEXT DEFAULT '3d',
  ADD COLUMN IF NOT EXISTS secondary_department_ids UUID[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_issues_location ON public.issues USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_issues_status ON public.issues (status);
CREATE INDEX IF NOT EXISTS idx_issues_reporter ON public.issues (reporter_id);
CREATE INDEX IF NOT EXISTS idx_issues_department ON public.issues (department_id);
CREATE INDEX IF NOT EXISTS idx_issues_secondary_departments ON public.issues USING GIN (secondary_department_ids);

-- 6. VOTES, CONFIRMATIONS, HISTORY
CREATE TABLE IF NOT EXISTS public.votes (
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  value INT NOT NULL CHECK (value IN (-1, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.confirmations (
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fixed BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (issue_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_id UUID NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  after_photo_url TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. BADGES & CONFIG
CREATE TABLE IF NOT EXISTS public.badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  points_required INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_badges (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS public.app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO public.app_config (key, value) VALUES
  ('spam_max', '5'),
  ('spam_radius_m', '50'),
  ('spam_window_hours', '24'),
  ('confirm_threshold', '3'),
  ('dispute_threshold', '2'),
  ('verify_window_hours', '72'),
  ('duplicate_radius_m', '30'),
  ('reopen_window_days', '14'),
  ('master_officer_token', 'GOVT-OFFICER-2025'),
  ('admin_access_code', 'PRADESHTA-ADMIN-2025')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

CREATE TABLE IF NOT EXISTS public.system_state (
  key TEXT PRIMARY KEY,
  last_sweep_at TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01'::timestamptz
);
INSERT INTO public.system_state (key, last_sweep_at) VALUES ('sweep', '1970-01-01')
ON CONFLICT (key) DO NOTHING;

-- 8. DEPARTMENT SECURITY TOKENS TABLE
CREATE TABLE IF NOT EXISTS public.department_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  token_code TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. RANKED ISSUES VIEW
DROP VIEW IF EXISTS public.issues_ranked CASCADE;
CREATE VIEW public.issues_ranked AS
SELECT
  i.id,
  i.reporter_id,
  i.department_id,
  i.category,
  i.severity,
  i.description,
  i.photo_url,
  i.location,
  ST_Y(i.location::geometry) AS lat,
  ST_X(i.location::geometry) AS lng,
  i.address,
  i.status,
  i.upvotes,
  i.downvotes,
  i.created_at,
  i.assigned_at,
  i.due_at,
  i.escalated_at,
  i.resolved_at,
  i.verify_deadline,
  i.reopened_count,
  i.notified_at,
  i.expected_timeframe,
  i.secondary_department_ids,
  (now() > i.due_at AND i.status NOT IN ('resolved')) AS is_overdue,
  (i.verify_deadline IS NOT NULL AND now() > i.verify_deadline) AS verification_expired,
  (
    (i.severity * 20) +
    ((i.upvotes - i.downvotes) * 5) +
    (i.reopened_count * 25) +
    CASE WHEN i.due_at IS NOT NULL AND now() > i.due_at THEN 30 ELSE 0 END +
    CASE 
      WHEN i.expected_timeframe = '24h' THEN 25
      WHEN i.expected_timeframe = '3d' THEN 10
      ELSE 0
    END +
    LEAST(50, EXTRACT(EPOCH FROM (now() - i.created_at)) / 86400 * 5)
  )::int AS priority_score
FROM public.issues i;

-- 10. RPC FUNCTIONS
CREATE OR REPLACE FUNCTION public.check_spam(
  p_user_id UUID,
  p_location GEOGRAPHY,
  p_radius_m INT DEFAULT 50,
  p_window_hours INT DEFAULT 24,
  p_max INT DEFAULT 5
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
    AND (center IS NULL OR ST_DWithin(center, p_location, radius_m))
  ORDER BY CASE WHEN center IS NOT NULL THEN ST_Distance(center, p_location) ELSE 999999 END
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 11. USER CREATION TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Citizen'),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_user_meta_data->>'role', 'citizen')
  )
  ON CONFLICT (id) DO UPDATE SET
    name = COALESCE(EXCLUDED.name, public.profiles.name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 12. SEED OFFICIAL MUNICIPAL DEPARTMENTS
INSERT INTO public.departments (name, categories, center, radius_m, contact_email) VALUES
  ('Roads & Infrastructure', ARRAY['pothole','road_damage','footpath','speed_bump','road_marking'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com'),
  ('Water Supply Board', ARRAY['water_leak','no_water','water_quality','drainage_overflow'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com'),
  ('Electricity Board', ARRAY['power_outage','exposed_wire','transformer','electric_pole'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com'),
  ('Solid Waste Management', ARRAY['garbage_dump','overflowing_bin','open_defecation','dead_animal'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com'),
  ('Street Lighting Division', ARRAY['broken_light','no_light','flickering_light','fallen_pole'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com'),
  ('Storm Water Drains', ARRAY['blocked_drain','manhole_open','flooding','sewage_leak'], ST_MakePoint(77.5946, 12.9716)::geography, 25000, 'pradeshta.demo@gmail.com')
ON CONFLICT (name) DO UPDATE SET contact_email = EXCLUDED.contact_email;

-- Seed department tokens for each department
INSERT INTO public.department_tokens (department_id, token_code)
SELECT id, UPPER(REPLACE(name, ' ', '')) || '-SECURE'
FROM public.departments
ON CONFLICT (token_code) DO NOTHING;

-- 13. ROW LEVEL SECURITY (RLS) POLICIES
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
ALTER TABLE public.department_tokens ENABLE ROW LEVEL SECURITY;

-- Idempotent RLS Policies
DROP POLICY IF EXISTS "Public read profiles" ON public.profiles;
CREATE POLICY "Public read profiles" ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read departments" ON public.departments;
CREATE POLICY "Public read departments" ON public.departments FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read issues" ON public.issues;
CREATE POLICY "Public read issues" ON public.issues FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert issues" ON public.issues;
CREATE POLICY "Public insert issues" ON public.issues FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read config" ON public.app_config;
CREATE POLICY "Public read config" ON public.app_config FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read department_tokens" ON public.department_tokens;
CREATE POLICY "Public read department_tokens" ON public.department_tokens FOR SELECT USING (true);

-- 14. STORAGE BUCKET: issue-photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('issue-photos', 'issue-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read Issue Photos" ON storage.objects;
CREATE POLICY "Public Read Issue Photos" ON storage.objects FOR SELECT USING (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Public Upload Issue Photos" ON storage.objects;
CREATE POLICY "Public Upload Issue Photos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'issue-photos');
