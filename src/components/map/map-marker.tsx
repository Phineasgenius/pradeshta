'use client';

import { useMemo } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { parsePostGISPoint } from '@/lib/geo';
import type { Issue } from '@/types';

interface MapMarkerProps {
  issue: Issue;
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
  const coords = parsePostGISPoint(issue.location);

  const icon = useMemo(() => {
    const color = STATUS_COLORS[issue.status] || '#06b6d4';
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
  }, [issue.status]);

  if (!coords) return null;

  return (
    <Marker position={[coords.lat, coords.lng]} icon={icon}>
      <Popup className="custom-issue-popup">
        <div className="w-52 p-1 space-y-2 text-zinc-900">
          {issue.photo_url && (
            <img
              src={issue.photo_url}
              alt={issue.category || 'Issue'}
              className="h-24 w-full rounded-lg object-cover"
            />
          )}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold capitalize text-zinc-700">
              <span>{issue.category?.replace('_', ' ') || 'Civic Issue'}</span>
              <span
                style={{ color: STATUS_COLORS[issue.status] || '#06b6d4' }}
                className="text-[10px] uppercase font-bold"
              >
                {issue.status.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-zinc-600 line-clamp-2 mt-1">
              {issue.description}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-zinc-100 text-xs">
            <span className="text-zinc-500">👍 {issue.upvotes}</span>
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
