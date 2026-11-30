// Single source of truth for issue categories.
// Values must match the categories used in supabase/seed.sql (departments + SLAs).
export interface CategoryDefinition {
  value: string;
  label: string;
  defaultSeverity: 1 | 2 | 3 | 4 | 5;
}

export const CATEGORIES: readonly CategoryDefinition[] = [
  // Critical (Level 5) - Immediate life safety / hazardous emergencies
  { value: 'manhole_open', label: 'Open manhole', defaultSeverity: 5 },
  { value: 'exposed_wire', label: 'Exposed wire', defaultSeverity: 5 },
  { value: 'flooding', label: 'Flooding', defaultSeverity: 5 },

  // Severe (Level 4) - Major infrastructure failure / health hazard
  { value: 'fallen_pole', label: 'Fallen pole', defaultSeverity: 4 },
  { value: 'transformer', label: 'Transformer issue', defaultSeverity: 4 },
  { value: 'sewage_leak', label: 'Sewage leak', defaultSeverity: 4 },
  { value: 'power_outage', label: 'Power outage', defaultSeverity: 4 },
  { value: 'drainage_overflow', label: 'Drainage overflow', defaultSeverity: 4 },
  { value: 'dead_animal', label: 'Dead animal', defaultSeverity: 4 },

  // Moderate (Level 3) - Standard civic repair
  { value: 'pothole', label: 'Pothole', defaultSeverity: 3 },
  { value: 'road_damage', label: 'Damaged road', defaultSeverity: 3 },
  { value: 'water_leak', label: 'Water leak', defaultSeverity: 3 },
  { value: 'no_water', label: 'No water supply', defaultSeverity: 3 },
  { value: 'water_quality', label: 'Water quality', defaultSeverity: 3 },
  { value: 'garbage_dump', label: 'Garbage dump', defaultSeverity: 3 },
  { value: 'blocked_drain', label: 'Blocked drain', defaultSeverity: 3 },
  { value: 'electric_pole', label: 'Electric pole', defaultSeverity: 3 },

  // Minor (Level 2) - Noticeable disruption / nuisance
  { value: 'overflowing_bin', label: 'Overflowing bin', defaultSeverity: 2 },
  { value: 'broken_light', label: 'Broken street light', defaultSeverity: 2 },
  { value: 'no_light', label: 'No street light', defaultSeverity: 2 },
  { value: 'footpath', label: 'Broken footpath', defaultSeverity: 2 },
  { value: 'open_defecation', label: 'Open defecation', defaultSeverity: 2 },

  // Low Impact (Level 1) - Minor maintenance / planned
  { value: 'speed_bump', label: 'Speed bump', defaultSeverity: 1 },
  { value: 'road_marking', label: 'Road marking', defaultSeverity: 1 },
  { value: 'flickering_light', label: 'Flickering light', defaultSeverity: 1 },

  // Other / Unassigned
  { value: 'other', label: 'Other', defaultSeverity: 3 },
] as const;

export const CATEGORY_VALUES: readonly string[] = CATEGORIES.map((c) => c.value);

export function isCategory(value: unknown): value is string {
  return typeof value === 'string' && CATEGORY_VALUES.includes(value);
}

export function getCategorySeverity(category: string): 1 | 2 | 3 | 4 | 5 {
  const found = CATEGORIES.find((c) => c.value === category);
  return found ? found.defaultSeverity : 3;
}
