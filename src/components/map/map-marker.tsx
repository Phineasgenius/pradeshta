'use client';

import { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import type { IssueRanked, IssueStatus } from '@/types';

const STATUS_COLORS: Record<IssueStatus, string> = {
  reported: '#71717a',
  assigned: '#3b82f6',
  in_progress: '#eab308',
  pending_verification: '#f97316',
  resolved: '#22c55e',
  reopened: '#ef4444',
};

function makeIcon(color: string, overdue: boolean) {
  const ring = overdue ? 'outline:2px solid #ef4444;outline-offset:2px;' : '';
  return L.divIcon({
    className: '',
    html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45);${ring}"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

const label = (s: string) => s.replace(/_/g, ' ');

export function MapMarker({ issue }: { issue: IssueRanked }) {
  const icon = useMemo(
    () => makeIcon(STATUS_COLORS[issue.status] ?? '#71717a', issue.is_overdue),
    [issue.status, issue.is_overdue]
  );

  if (typeof issue.lat !== 'number' || typeof issue.lng !== 'number') return null;

  return (
    <Marker position={[issue.lat, issue.lng]} icon={icon}>
      <Popup>
        <div style={{ minWidth: 180, maxWidth: 240 }}>
          <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>
            {issue.category ? label(issue.category) : 'Issue'}
          </div>
          <div style={{ fontSize: 12, color: '#6b7280', textTransform: 'capitalize', marginBottom: 4 }}>
            {label(issue.status)}
            {issue.is_overdue ? ' · overdue' : ''}
          </div>
          <div style={{ fontSize: 13, marginBottom: 6 }}>{issue.description}</div>
          <a
            href={`/issues/${issue.id}`}
            style={{ fontSize: 13, color: '#0891b2', fontWeight: 600 }}
          >
            View details →
          </a>
        </div>
      </Popup>
    </Marker>
  );
}
