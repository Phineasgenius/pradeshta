'use client';

import dynamic from 'next/dynamic';
import type { LatLng } from '@/types';

interface IssueMapProps {
  center?: LatLng;
  zoom?: number;
  children?: React.ReactNode;
  className?: string;
  issues?: import('@/types').Issue[];
}

const MapInner = dynamic(() => import('./map-inner'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse bg-gray-200 dark:bg-gray-800 rounded-xl" />
  ),
});

export function IssueMap(props: IssueMapProps) {
  return <MapInner {...props} />;
}
