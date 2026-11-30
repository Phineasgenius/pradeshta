-- ═══════════════════════════════════════════
-- SEED DATA — Pradeshta Demo
-- ═══════════════════════════════════════════

-- Demo departments (centered around Bangalore, India)
INSERT INTO public.departments (name, categories, center, radius_m, contact_email) VALUES
  ('Roads & Infrastructure', ARRAY['pothole','road_damage','footpath','speed_bump','road_marking'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com'),
  ('Water Supply', ARRAY['water_leak','no_water','water_quality','drainage_overflow'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com'),
  ('Electricity', ARRAY['power_outage','exposed_wire','transformer','electric_pole'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com'),
  ('Sanitation', ARRAY['garbage_dump','overflowing_bin','open_defecation','dead_animal'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com'),
  ('Street Lights', ARRAY['broken_light','no_light','flickering_light','fallen_pole'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com'),
  ('Drainage', ARRAY['blocked_drain','manhole_open','flooding','sewage_leak'], ST_MakePoint(77.5946, 12.9716)::geography, 15000, 'pradeshta.demo@gmail.com');

-- Category SLAs (hours)
INSERT INTO public.category_sla (category, sla_hours) VALUES
  ('pothole', 72), ('road_damage', 96), ('footpath', 120), ('speed_bump', 168), ('road_marking', 120),
  ('water_leak', 24), ('no_water', 12), ('water_quality', 48), ('drainage_overflow', 24),
  ('power_outage', 6), ('exposed_wire', 4), ('transformer', 24), ('electric_pole', 48),
  ('garbage_dump', 24), ('overflowing_bin', 12), ('open_defecation', 48), ('dead_animal', 12),
  ('broken_light', 48), ('no_light', 48), ('flickering_light', 72), ('fallen_pole', 24),
  ('blocked_drain', 24), ('manhole_open', 6), ('flooding', 4), ('sewage_leak', 12);

-- Demo badges
INSERT INTO public.badges (name, description, icon, points_required) VALUES
  ('First Report', 'Filed your first civic issue', '🏁', 0),
  ('Active Citizen', 'Filed 10 reports', '⭐', 100),
  ('Watchdog', 'Filed 50 reports', '🐕', 500),
  ('Verifier', 'Confirmed 10 resolutions', '✅', 150),
  ('Community Hero', 'Earned 1000 points', '🦸', 1000);

-- NOTE: Demo officers must be created after they sign up via the app.
-- After signup, promote them with:
--   UPDATE public.profiles SET role = 'officer', department_id = '<dept_id>' WHERE id = '<user_id>';
--   UPDATE public.profiles SET role = 'admin' WHERE id = '<user_id>';