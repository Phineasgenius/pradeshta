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

-- ═══════════════════════════════════════════
-- DEMO CIVIC ISSUES (Bangalore Region)
-- ═══════════════════════════════════════════

INSERT INTO public.issues (
  id,
  category,
  severity,
  description,
  photo_url,
  location,
  address,
  status,
  upvotes,
  downvotes,
  created_at,
  due_at,
  verify_deadline
) VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'pothole',
    4,
    'Large dangerous crater-sized pothole on 100 Feet Road causing vehicle damage and traffic bottleneck.',
    'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop',
    ST_MakePoint(77.6412, 12.9784)::geography,
    '100 Feet Rd, near 12th Main Junction, Indiranagar, Bengaluru',
    'in_progress',
    18,
    1,
    now() - interval '2 days',
    now() + interval '1 day',
    null
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'garbage_dump',
    3,
    'Overflowing garbage bin and unauthorized waste dump spilling onto the pedestrian footpath.',
    'https://images.unsplash.com/photo-1605600659908-0ef719419d41?w=800&auto=format&fit=crop',
    ST_MakePoint(77.6101, 12.9352)::geography,
    '5th Block, 80 Feet Road, Koramangala, Bengaluru',
    'reported',
    9,
    0,
    now() - interval '6 hours',
    now() + interval '18 hours',
    null
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'broken_light',
    2,
    'Three consecutive street lights not functioning, making the stretch completely dark at night.',
    'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&auto=format&fit=crop',
    ST_MakePoint(77.5806, 12.9250)::geography,
    '9th Main Rd, 4th Block, Jayanagar, Bengaluru',
    'assigned',
    5,
    0,
    now() - interval '1 day',
    now() + interval '1 day',
    null
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    'water_leak',
    4,
    'Major municipal pipeline burst with clean water flooding the street since early morning.',
    'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?w=800&auto=format&fit=crop',
    ST_MakePoint(77.5684, 13.0033)::geography,
    'Margosa Road, 8th Cross, Malleshwaram, Bengaluru',
    'pending_verification',
    24,
    2,
    now() - interval '3 days',
    now() - interval '1 day',
    now() + interval '2 days'
  ),
  (
    '55555555-5555-5555-5555-555555555555',
    'exposed_wire',
    5,
    'Exposed live electricity cable hanging low near school entrance. Urgent safety hazard!',
    'https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?w=800&auto=format&fit=crop',
    ST_MakePoint(77.6389, 12.9116)::geography,
    'Sector 2, 27th Main Rd, HSR Layout, Bengaluru',
    'assigned',
    32,
    0,
    now() - interval '3 hours',
    now() + interval '1 hour',
    null
  ),
  (
    '66666666-6666-6666-6666-666666666666',
    'manhole_open',
    5,
    'Uncovered deep sewage manhole left open without barricades or warning signs.',
    'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop',
    ST_MakePoint(77.7499, 12.9698)::geography,
    'ITPL Main Rd, near Pattandur Agrahara, Whitefield, Bengaluru',
    'in_progress',
    29,
    1,
    now() - interval '4 hours',
    now() + interval '2 hours',
    null
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'flooding',
    4,
    'Stormwater drain blocked with silt, causing rainwater flooding on the main roadway.',
    'https://images.unsplash.com/photo-1547683905-f686c993aae5?w=800&auto=format&fit=crop',
    ST_MakePoint(77.6033, 12.9756)::geography,
    'Residency Road, Ashok Nagar, Bengaluru',
    'resolved',
    14,
    0,
    now() - interval '5 days',
    now() - interval '4 days',
    null
  ),
  (
    '88888888-8888-8888-8888-888888888888',
    'road_damage',
    3,
    'Crumbling asphalt and deep trench dug up by cable operators left unpaved.',
    'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=800&auto=format&fit=crop',
    ST_MakePoint(77.5913, 12.9767)::geography,
    'Cubbon Park Outer Ring, Kasturba Road, Bengaluru',
    'reopened',
    21,
    3,
    now() - interval '4 days',
    now() - interval '1 day',
    null
  ),
  (
    '99999999-9999-9999-9999-999999999999',
    'footpath',
    2,
    'Broken paving slabs on footpath posing tripping hazard for senior citizens.',
    'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?w=800&auto=format&fit=crop',
    ST_MakePoint(77.5855, 12.9344)::geography,
    'South End Circle, Basavanagudi, Bengaluru',
    'reported',
    6,
    0,
    now() - interval '12 hours',
    now() + interval '4 days',
    null
  ),
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'speed_bump',
    2,
    'Unpainted speed breaker without reflective warning markings, invisible after sunset.',
    'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop',
    ST_MakePoint(77.6245, 12.9279)::geography,
    '1st Block, Sarjapur Main Road, Koramangala, Bengaluru',
    'assigned',
    11,
    1,
    now() - interval '1 day',
    now() + interval '6 days',
    null
  );

-- Route demo issues to departments
UPDATE public.issues i
SET department_id = (
  SELECT d.id FROM public.departments d
  WHERE i.category = ANY(d.categories)
  LIMIT 1
);

-- Demo status history entries
INSERT INTO public.status_history (issue_id, status, note, after_photo_url, created_at) VALUES
  ('11111111-1111-1111-1111-111111111111', 'reported', 'Citizen filed complaint with photo evidence', null, now() - interval '2 days'),
  ('11111111-1111-1111-1111-111111111111', 'assigned', 'Auto-routed to Roads & Infrastructure department', null, now() - interval '1 day 20 hours'),
  ('11111111-1111-1111-1111-111111111111', 'in_progress', 'Road repair crew assigned with cold mix asphalt', null, now() - interval '6 hours'),

  ('44444444-4444-4444-4444-444444444444', 'reported', 'Citizen reported water main burst', null, now() - interval '3 days'),
  ('44444444-4444-4444-4444-444444444444', 'assigned', 'Water Supply maintenance team assigned', null, now() - interval '2 days 20 hours'),
  ('44444444-4444-4444-4444-444444444444', 'in_progress', 'Pipeline excavation in progress', null, now() - interval '2 days'),
  ('44444444-4444-4444-4444-444444444444', 'pending_verification', 'Pipe valve replaced and tested. Awaiting citizen confirmation.', 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop', now() - interval '1 day'),

  ('77777777-7777-7777-7777-777777777777', 'reported', 'Flooding reported', null, now() - interval '5 days'),
  ('77777777-7777-7777-7777-777777777777', 'assigned', 'Drainage department assigned', null, now() - interval '4 days 20 hours'),
  ('77777777-7777-7777-7777-777777777777', 'in_progress', 'Suction vehicle deployed', null, now() - interval '4 days 12 hours'),
  ('77777777-7777-7777-7777-777777777777', 'resolved', 'Drain cleared and flow restored. Confirmed by 3 citizens.', 'https://images.unsplash.com/photo-1541888946425-d0fbb186156f?w=800&auto=format&fit=crop', now() - interval '4 days');

-- ═══════════════════════════════════════════
-- OFFICER PROMOTION NOTE
-- ═══════════════════════════════════════════
-- NOTE: Demo officers must be created after they sign up via the app.
-- After signup, promote them with:
--   UPDATE public.profiles SET role = 'officer', department_id = (SELECT id FROM public.departments WHERE name = 'Roads & Infrastructure' LIMIT 1) WHERE id = '<user_id>';
--   UPDATE public.profiles SET role = 'admin' WHERE id = '<user_id>';