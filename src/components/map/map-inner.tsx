'use client';

import { MapContainer, TileLayer } from 'react-leaflet';
import type { IssueRanked, LatLng } from '@/types';
import { MapMarker } from './map-marker';
import 'leaflet/dist/leaflet.css';

// Free OpenStreetMap tiles, no API key. Dark mode is done with CSS (see globals.css).
const OSM_TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

interface MapInnerProps {
  center?: LatLng;
  zoom?: number;
  issues?: IssueRanked[];
  children?: React.ReactNode;
  className?: string;
}

export default function MapInner({
  center,
  zoom = 13,
  issues = [],
  children,
  className,
}: MapInnerProps) {
  const c = center || { lat: 12.9716, lng: 77.5946 };

  return (
    <MapContainer
      center={[c.lat, c.lng]}
      zoom={zoom}
      className={`h-full w-full rounded-2xl osm-dark-tiles ${className || ''}`}
      zoomControl={false}
    >
      <TileLayer url={OSM_TILE} attribution={OSM_ATTRIBUTION} />
      {issues.map((issue) => (
        <MapMarker key={issue.id} issue={issue} />
      ))}
      {children}
    </MapContainer>
  );
}
