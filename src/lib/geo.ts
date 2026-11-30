import type { LatLng } from '@/types';

/** Convert PostGIS geography point to LatLng. */
export function parsePostGISPoint(point: unknown): LatLng | null {
  if (!point) return null;

  // Handle GeoJSON format
  if (typeof point === 'object' && point !== null) {
    const geo = point as { type?: string; coordinates?: number[] };
    if (geo.type === 'Point' && geo.coordinates) {
      return { lat: geo.coordinates[1], lng: geo.coordinates[0] };
    }
  }

  // Handle WKT format: POINT(lng lat)
  if (typeof point === 'string') {
    const match = point.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/);
    if (match) {
      return { lat: parseFloat(match[2]), lng: parseFloat(match[1]) };
    }
  }

  return null;
}

/** Create a PostGIS-compatible point string for RPC calls. */
export function toPostGISPoint(lat: number, lng: number): string {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

/** Calculate distance between two points in meters (Haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDlat = Math.sin(dLat / 2);
  const sinDlng = Math.sin(dLng / 2);
  const h =
    sinDlat * sinDlat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinDlng *
      sinDlng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
