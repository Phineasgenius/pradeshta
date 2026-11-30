// Single source of truth for issue categories.
// Values must match the categories used in supabase/seed.sql (departments + SLAs).
export const CATEGORIES = [
  { value: 'pothole', label: 'Pothole' },
  { value: 'road_damage', label: 'Damaged road' },
  { value: 'footpath', label: 'Broken footpath' },
  { value: 'speed_bump', label: 'Speed bump' },
  { value: 'road_marking', label: 'Road marking' },
  { value: 'water_leak', label: 'Water leak' },
  { value: 'no_water', label: 'No water supply' },
  { value: 'water_quality', label: 'Water quality' },
  { value: 'drainage_overflow', label: 'Drainage overflow' },
  { value: 'power_outage', label: 'Power outage' },
  { value: 'exposed_wire', label: 'Exposed wire' },
  { value: 'transformer', label: 'Transformer issue' },
  { value: 'electric_pole', label: 'Electric pole' },
  { value: 'garbage_dump', label: 'Garbage dump' },
  { value: 'overflowing_bin', label: 'Overflowing bin' },
  { value: 'open_defecation', label: 'Open defecation' },
  { value: 'dead_animal', label: 'Dead animal' },
  { value: 'broken_light', label: 'Broken street light' },
  { value: 'no_light', label: 'No street light' },
  { value: 'flickering_light', label: 'Flickering light' },
  { value: 'fallen_pole', label: 'Fallen pole' },
  { value: 'blocked_drain', label: 'Blocked drain' },
  { value: 'manhole_open', label: 'Open manhole' },
  { value: 'flooding', label: 'Flooding' },
  { value: 'sewage_leak', label: 'Sewage leak' },
  // No department matches "other": it stays in the unassigned queue for triage.
  { value: 'other', label: 'Other' },
] as const;

export const CATEGORY_VALUES: readonly string[] = CATEGORIES.map((c) => c.value);

export function isCategory(value: unknown): value is string {
  return typeof value === 'string' && CATEGORY_VALUES.includes(value);
}
