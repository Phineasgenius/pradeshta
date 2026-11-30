'use client';

import { useMap } from 'react-leaflet';
import { useEffect } from 'react';
import { useTheme } from '@/hooks/useTheme';

/**
 * Ensures Leaflet recalculates container dimensions on theme or viewport changes.
 */
export function TileLayerSwitcher() {
  const map = useMap();
  const { theme } = useTheme();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);
    return () => clearTimeout(timer);
  }, [theme, map]);

  return null;
}
