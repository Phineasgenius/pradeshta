-- ══════════════════════════════════════════════════════════════
-- Pradeshta: Master Permissions & Database Fix
-- File: supabase/migrations/0005_fix_permissions_and_views.sql
-- Run this in your Supabase Project > SQL Editor
-- ══════════════════════════════════════════════════════════════

-- 1. Grant schema usage and privileges to anon, authenticated, and service_role
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;

-- 2. Ensure RLS policies allow issue creation and reading
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Auth users create issues" ON public.issues;
DROP POLICY IF EXISTS "Public create issues" ON public.issues;
CREATE POLICY "Public create issues" ON public.issues FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public read issues" ON public.issues;
CREATE POLICY "Public read issues" ON public.issues FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public update issues" ON public.issues;
CREATE POLICY "Public update issues" ON public.issues FOR UPDATE USING (true);

-- 3. Storage Bucket & Policies for Issue Photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('issue-photos', 'issue-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read Issue Photos" ON storage.objects;
CREATE POLICY "Public Read Issue Photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'issue-photos');

DROP POLICY IF EXISTS "Public Upload Issue Photos" ON storage.objects;
CREATE POLICY "Public Upload Issue Photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'issue-photos');

-- 4. Drop and recreate issues_ranked view cleanly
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

GRANT SELECT ON public.issues_ranked TO postgres, anon, authenticated, service_role;
