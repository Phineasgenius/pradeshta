-- ══════════════════════════════════════════════════════════════
-- Pradeshta: Feature Expansion & Governance Migration
-- Migration: 0004_officer_multidept_features.sql
-- Run this in your Supabase Project > SQL Editor
-- ══════════════════════════════════════════════════════════════

-- 1. Add Citizen Expected Timeframe and Multi-Department Support to Issues
ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS expected_timeframe TEXT DEFAULT '3d',
  ADD COLUMN IF NOT EXISTS secondary_department_ids UUID[] DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_issues_secondary_departments 
  ON public.issues USING GIN (secondary_department_ids);

-- 2. Add Officer Verification and Approval Fields to Profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved' 
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS badge_id TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_approval 
  ON public.profiles (approval_status, role);

-- 3. Department Security Passcodes / Access Tokens
-- Used to verify that someone claiming to be an officer is authorized by that department
CREATE TABLE IF NOT EXISTS public.department_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  token_code TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed default master token and department-specific tokens
INSERT INTO public.app_config (key, value) VALUES
  ('master_officer_token', 'GOVT-OFFICER-2025'),
  ('admin_access_code', 'PRADESHTA-ADMIN-2025')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Populate initial department tokens if departments exist
INSERT INTO public.department_tokens (department_id, token_code)
SELECT id, UPPER(REPLACE(name, ' ', '')) || '-SECURE'
FROM public.departments
ON CONFLICT (token_code) DO NOTHING;

-- 4. Storage Bucket & Policies for Issue Photos
-- Ensure issue-photos bucket exists and is public
INSERT INTO storage.buckets (id, name, public)
VALUES ('issue-photos', 'issue-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow public access to read photos
DROP POLICY IF EXISTS "Public Read Issue Photos" ON storage.objects;
CREATE POLICY "Public Read Issue Photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'issue-photos');

-- Allow both authenticated and anonymous users to upload issue photos
DROP POLICY IF EXISTS "Public Upload Issue Photos" ON storage.objects;
CREATE POLICY "Public Upload Issue Photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'issue-photos');

-- 5. Update issues_ranked view to include expected_timeframe & secondary_department_ids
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
