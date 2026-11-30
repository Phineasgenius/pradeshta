'use client';

import dynamic from 'next/dynamic';
import type { Issue, IssueRanked, LatLng } from '@/types';

interface IssueMapProps {
  center?: LatLng;
  zoom?: number;
  issues?: (Issue | IssueRanked)[];
  children?: React.ReactNode;
  className?: string;
}

const MapInner = dynamic(() => import('./map-inner'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse bg-zinc-200 dark:bg-zinc-800 rounded-xl" />
  ),
});

export function IssueMap(props: IssueMapProps) {
  return <MapInner {...(props as any)} />;
}
