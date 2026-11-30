'use client';

import { useMemo } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { parsePostGISPoint } from '@/lib/geo';
import type { Issue, IssueRanked, IssueStatus } from '@/types';

interface MapMarkerProps {
  issue: Issue | IssueRanked;
}

const STATUS_COLORS: Record<string, string> = {
  reported: '#71717a',
  assigned: '#3b82f6',
  in_progress: '#eab308',
  pending_verification: '#f97316',
  resolved: '#22c55e',
  reopened: '#ef4444',
};

export function MapMarker({ issue }: MapMarkerProps) {
  const isOverdue = Boolean((issue as any).is_overdue);
  const color = STATUS_COLORS[issue.status] || '#06b6d4';

  const icon = useMemo(() => {
    const ring = isOverdue ? 'outline: 2.5px solid #ef4444; outline-offset: 2px;' : '';
    return L.divIcon({
      className: 'custom-map-pin',
      html: `
        <div style="
          width: 28px;
          height: 28px;
          background: ${color};
          border: 2.5px solid white;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 3px 8px rgba(0,0,0,0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          ${ring}
        ">
          <div style="
            width: 8px;
            height: 8px;
            background: white;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
      popupAnchor: [0, -28],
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
        <div className="w-52 p-1 space-y-2 text-zinc-900">
          {photo && (
            <img
              src={photo}
              alt={issue.category || 'Issue'}
              className="h-24 w-full rounded-lg object-cover"
            />
          )}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold capitalize text-zinc-700">
              <span>{issue.category?.replace(/_/g, ' ') || 'Civic Issue'}</span>
              <span
                style={{ color }}
                className="text-[10px] uppercase font-bold"
              >
                {issue.status.replace(/_/g, ' ')}
                {isOverdue && ' · OVERDUE'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 line-clamp-2 mt-1">
              {issue.description}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-zinc-100 text-xs">
            <span className="text-zinc-500">👍 {issue.upvotes ?? 0}</span>
            <Link
              href={`/issues/${issue.id}`}
              className="text-cyan-600 font-medium hover:underline text-xs"
            >
              Details →
            </Link>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}
