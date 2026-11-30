import { useCallback } from 'react';
import { useTranslation } from './context';
import { CATEGORIES } from '@/lib/categories';

const SEVERITY_KEYS = ['low', 'minor', 'moderate', 'high', 'critical'];

/** Translated labels for DB enums (status, category, severity) and relative times. */
export function useLabels() {
  const { t, locale } = useTranslation();

  const status = useCallback(
    (s: string) => t(`status.${s}`, s.replace(/_/g, ' ')),
    [t]
  );
  const category = useCallback(
    (c?: string | null) => {
      if (!c) return t('category.other', 'Other');
      const fallback = CATEGORIES.find((x) => x.value === c)?.label ?? c.replace(/_/g, ' ');
      return t(`category.${c}`, fallback);
    },
    [t]
  );
  const severity = useCallback(
    (n: number) => t(`severity.${SEVERITY_KEYS[Math.min(4, Math.max(0, n - 1))]}`, String(n)),
    [t]
  );
  const timeAgo = useCallback(
    (iso: string) => {
      const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
      let value = -mins;
      let unit: Intl.RelativeTimeFormatUnit = 'minute';
      if (mins >= 60 * 24) { value = -Math.floor(mins / 1440); unit = 'day'; }
      else if (mins >= 60) { value = -Math.floor(mins / 60); unit = 'hour'; }
      try {
        return new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' }).format(value, unit);
      } catch {
        return new Date(iso).toLocaleDateString();
      }
    },
    [locale]
  );
  const date = useCallback(
    (iso: string) => {
      try { return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }); }
      catch { return new Date(iso).toLocaleDateString(); }
    },
    [locale]
  );

  return { status, category, severity, timeAgo, date, SEVERITY_KEYS };
}
