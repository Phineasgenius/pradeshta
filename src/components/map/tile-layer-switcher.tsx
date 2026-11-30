'use client';

import { useMap } from 'react-leaflet';
import { useEffect } from 'react';
import { useTheme } from '@/hooks/useTheme';

// TODO: Reactively switch tile layers when theme changes using useMap()

export function TileLayerSwitcher() {
  const map = useMap();
  const { theme } = useTheme();

  useEffect(() => {
    // TODO: Remove old tile layer and add new one based on theme
    map.invalidateSize();
  }, [theme, map]);

  return null;
}
