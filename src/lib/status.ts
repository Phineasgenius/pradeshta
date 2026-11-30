export const STATUS_COLORS: Record<string, string> = {
  reported: '#a1a1aa',
  assigned: '#3b82f6',
  in_progress: '#d97706',
  pending_verification: '#ea580c',
  resolved: '#16a34a',
  reopened: '#dc2626',
};

export interface SeverityStyle {
  level: number;
  label: string;
  color: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  ringColor: string;
}

export const SEVERITY_CONFIG: Record<number, SeverityStyle> = {
  1: {
    level: 1,
    label: 'Low Impact',
    color: '#10b981',
    bgColor: 'bg-emerald-50 dark:bg-emerald-950/40',
    textColor: 'text-emerald-700 dark:text-emerald-400',
    borderColor: 'border-emerald-200 dark:border-emerald-800',
    ringColor: 'ring-emerald-500/20',
  },
  2: {
    level: 2,
    label: 'Minor',
    color: '#0ea5e9',
    bgColor: 'bg-sky-50 dark:bg-sky-950/40',
    textColor: 'text-sky-700 dark:text-sky-400',
    borderColor: 'border-sky-200 dark:border-sky-800',
    ringColor: 'ring-sky-500/20',
  },
  3: {
    level: 3,
    label: 'Moderate',
    color: '#f59e0b',
    bgColor: 'bg-amber-50 dark:bg-amber-950/40',
    textColor: 'text-amber-700 dark:text-amber-400',
    borderColor: 'border-amber-200 dark:border-amber-800',
    ringColor: 'ring-amber-500/20',
  },
  4: {
    level: 4,
    label: 'Severe',
    color: '#f97316',
    bgColor: 'bg-orange-50 dark:bg-orange-950/40',
    textColor: 'text-orange-700 dark:text-orange-400',
    borderColor: 'border-orange-200 dark:border-orange-800',
    ringColor: 'ring-orange-500/20',
  },
  5: {
    level: 5,
    label: 'Critical / Urgent',
    color: '#ef4444',
    bgColor: 'bg-red-50 dark:bg-red-950/40',
    textColor: 'text-red-700 dark:text-red-400',
    borderColor: 'border-red-300 dark:border-red-800',
    ringColor: 'ring-red-500/30',
  },
};

export const TIMEFRAME_LABELS: Record<string, { label: string; badge: string; days: number }> = {
  '24h': { label: 'Within 24 Hours (Urgent)', badge: 'Urgent (24h)', days: 1 },
  '3d': { label: '2 - 3 Days (Standard)', badge: '2-3 Days', days: 3 },
  '1w': { label: 'Within 1 Week (Planned)', badge: '1 Week', days: 7 },
  '1m': { label: 'Within 1 Month (Major)', badge: '1 Month', days: 30 },
};

export function getSeverityStyle(severity: number): SeverityStyle {
  return SEVERITY_CONFIG[severity] || SEVERITY_CONFIG[3];
}
