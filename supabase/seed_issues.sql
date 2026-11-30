-- ═══════════════════════════════════════════
-- Demo issues around Bengaluru. Run ONCE, after 0002_fixes.sql.
-- (Running it twice creates duplicates.)
-- ═══════════════════════════════════════════

INSERT INTO public.issues
  (description, category, severity, location, address, status, upvotes, downvotes,
   created_at, resolved_at, verify_deadline, reopened_count)
VALUES
  ('Large pothole near the bus stop, two-wheelers swerving into traffic.', 'pothole', 4,
   ST_SetSRID(ST_MakePoint(77.6063, 12.9756), 4326)::geography, 'MG Road, Bengaluru',
   'reported', 14, 1, now() - interval '4 days', NULL, NULL, 0),

  ('Garbage pile growing beside the footpath, not cleared for several days.', 'garbage_dump', 3,
   ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography, '100 Feet Road, Indiranagar',
   'reported', 9, 0, now() - interval '20 hours', NULL, NULL, 0),

  ('Street light has been out for a week, the lane is very dark at night.', 'broken_light', 3,
   ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, '5th Block, Koramangala',
   'in_progress', 6, 0, now() - interval '2 days', NULL, NULL, 0),

  ('Water pipe leaking onto the road, water running continuously.', 'water_leak', 4,
   ST_SetSRID(ST_MakePoint(77.5832, 12.9250), 4326)::geography, '4th Block, Jayanagar',
   'reported', 11, 0, now() - interval '30 hours', NULL, NULL, 0),

  ('Blocked storm drain, water collects on the road after every shower.', 'blocked_drain', 4,
   ST_SetSRID(ST_MakePoint(77.5703, 13.0035), 4326)::geography, '8th Cross, Malleshwaram',
   'pending_verification', 5, 0, now() - interval '3 days', NULL, now() + interval '48 hours', 0),

  ('Exposed live wire hanging low from a pole near a school gate.', 'exposed_wire', 5,
   ST_SetSRID(ST_MakePoint(77.5728, 12.9767), 4326)::geography, 'Near Majestic bus station',
   'reported', 17, 0, now() - interval '3 hours', NULL, NULL, 0),

  ('Open manhole without a cover on a busy road, a serious hazard.', 'manhole_open', 5,
   ST_SetSRID(ST_MakePoint(77.6050, 12.9857), 4326)::geography, 'Shivajinagar main road',
   'in_progress', 22, 0, now() - interval '5 hours', NULL, NULL, 0),

  ('Overflowing public bin, waste spilling onto the street.', 'overflowing_bin', 2,
   ST_SetSRID(ST_MakePoint(77.6412, 12.9116), 4326)::geography, 'HSR Layout Sector 2',
   'resolved', 4, 0, now() - interval '6 days', now() - interval '2 days', NULL, 0),

  ('Road surface badly broken after the rains, the earlier repair did not hold.', 'road_damage', 3,
   ST_SetSRID(ST_MakePoint(77.5970, 13.0358), 4326)::geography, 'Hebbal flyover service road',
   'reopened', 8, 0, now() - interval '9 days', NULL, NULL, 1),

  ('Flooded underpass, vehicles getting stuck.', 'flooding', 4,
   ST_SetSRID(ST_MakePoint(77.5740, 12.9422), 4326)::geography, 'Basavanagudi underpass',
   'reported', 12, 0, now() - interval '1 hour', NULL, NULL, 0);

-- Timeline rows for the issues that were inserted in a later status
INSERT INTO public.status_history (issue_id, status, note, created_at)
SELECT id, status, 'Status updated by department', created_at + interval '6 hours'
FROM public.issues
WHERE reporter_id IS NULL
  AND status IN ('in_progress', 'pending_verification', 'resolved', 'reopened');
