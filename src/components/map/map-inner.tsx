'use client';

import { useState } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { useTheme } from '@/hooks/useTheme';
import type { LatLng } from '@/types';
import 'leaflet/dist/leaflet.css';

const CARTO_API_KEY = process.env.NEXT_PUBLIC_CARTO_API_KEY;

const CARTO_TILES = {
  light: `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png${CARTO_API_KEY ? `?api_key=${CARTO_API_KEY}` : ''}`,
  dark: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png${CARTO_API_KEY ? `?api_key=${CARTO_API_KEY}` : ''}`,
};

// Free OpenStreetMap tiles require no API key (styled dark via CSS in dark mode)
const OSM_TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const CARTO_ATTRIBUTION =
  '&copy; <a href="https://carto.com">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

import { MapMarker } from './map-marker';
import type { Issue } from '@/types';

interface MapInnerProps {
  center?: LatLng;
  zoom?: number;
  children?: React.ReactNode;
  className?: string;
  issues?: Issue[];
}

export default function MapInner({
  center,
  zoom = 13,
  children,
  className,
  issues = [],
}: MapInnerProps) {
  const { theme } = useTheme();
  const [cartoFailed, setCartoFailed] = useState(false);
  const defaultCenter = center || { lat: 12.9716, lng: 77.5946 };

  const useCarto = Boolean(CARTO_API_KEY) && !cartoFailed;
  const tileUrl = useCarto ? CARTO_TILES[theme] : OSM_TILE;
  const attribution = useCarto ? CARTO_ATTRIBUTION : OSM_ATTRIBUTION;

  return (
    <MapContainer
      center={[defaultCenter.lat, defaultCenter.lng]}
      zoom={zoom}
      className={`h-full w-full rounded-2xl ${!useCarto ? 'osm-dark-tiles' : ''} ${className || ''}`}
      zoomControl={false}
    >
      <TileLayer
        key={useCarto ? `carto-${theme}` : 'osm'}
        url={tileUrl}
        attribution={attribution}
        eventHandlers={
          useCarto
            ? {
                tileerror: () => {
                  setCartoFailed(true);
                },
              }
            : undefined
        }
      />
      {issues.map((issue) => (
        <MapMarker key={issue.id} issue={issue} />
      ))}
      {children}
    </MapContainer>
  );
}
