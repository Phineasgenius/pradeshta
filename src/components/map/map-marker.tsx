'use client';

import { useMemo } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { parsePostGISPoint } from '@/lib/geo';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
import type { Issue, IssueRanked, IssueStatus } from '@/types';

interface MapMarkerProps {
  issue: Issue | IssueRanked;
}

export function MapMarker({ issue }: MapMarkerProps) {
  const lab = useLabels();
  const { t } = useTranslation();
  const isOverdue = Boolean((issue as any).is_overdue);
  const color = STATUS_COLORS[issue.status] || '#06b6d4';

  const icon = useMemo(() => {
    const ring = isOverdue ? 'box-shadow: 0 0 0 3px rgba(220,38,38,0.35), 0 1px 4px rgba(0,0,0,0.4);' : 'box-shadow: 0 1px 4px rgba(0,0,0,0.4);';
    return L.divIcon({
      className: 'custom-map-pin',
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #fff;${ring}"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
      popupAnchor: [0, -10],
    });
  }, [issue.status, color, isOverdue]);

  const coords = useMemo(() => {
    if (typeof (issue as any).lat === 'number' && typeof (issue as any).lng === 'number') {
      return { lat: (issue as any).lat, lng: (issue as any).lng };
    }
    if ((issue as any).location) {
      return parsePostGISPoint((issue as any).location);
    }
    return null;
  }, [issue]);

  if (!coords) return null;

  const photo = (issue as any).photo_url || ((issue as any).photos && (issue as any).photos[0]);

  return (
    <Marker position={[coords.lat, coords.lng]} icon={icon}>
      <Popup className="custom-issue-popup">
        <div className="w-52 space-y-2 p-1 text-zinc-900">
          {photo && (
            <img
              src={photo}
              alt={lab.category(issue.category)}
              className="h-24 w-full rounded-md object-cover"
            />
          )}
          <div>
            <p className="text-[13px] font-semibold text-zinc-900">{lab.category(issue.category)}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
              {lab.status(issue.status)}
              {isOverdue && <span className="text-red-600"> · {t('issues.overdue', 'Overdue')}</span>}
            </p>
            <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-zinc-600">{issue.description}</p>
          </div>
          <div className="flex items-center justify-between border-t border-zinc-100 pt-2 text-xs">
            <span className="text-zinc-500">
              {(issue.upvotes ?? 0) - (issue.downvotes ?? 0)} {t('issue.votes', 'Votes').toLowerCase()}
            </span>
            <Link href={`/issues/${issue.id}`} className="font-medium text-zinc-900 hover:underline">
              {t('issue.details', 'Details')} →
            </Link>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}
