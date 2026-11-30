'use client';

import { MapContainer, TileLayer } from 'react-leaflet';
import { useTheme } from '@/hooks/useTheme';
import type { LatLng } from '@/types';
import 'leaflet/dist/leaflet.css';

const TILES = {
  light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png',
  dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
};

const ATTRIBUTION =
  '&copy; <a href="https://carto.com">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

interface MapInnerProps {
  center?: LatLng;
  zoom?: number;
  children?: React.ReactNode;
  className?: string;
}

export default function MapInner({
  center,
  zoom = 13,
  children,
  className,
}: MapInnerProps) {
  const { theme } = useTheme();
  const defaultCenter = center || { lat: 12.9716, lng: 77.5946 };

  return (
    <MapContainer
      center={[defaultCenter.lat, defaultCenter.lng]}
      zoom={zoom}
      className={`h-full w-full rounded-xl ${className || ''}`}
      zoomControl={false}
    >
      <TileLayer url={TILES[theme]} attribution={ATTRIBUTION} />
      {children}
    </MapContainer>
  );
}
