'use client';

import { useState } from 'react';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
};

/**
 * WhatsApp-styled default "no-DP" silhouette avatar icon.
 * Features the signature light grey background with white head & shoulders profile.
 */
export function WhatsAppDefaultAvatar({ className = 'h-full w-full' }: { className?: string }) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-full bg-[#DFE5E7] dark:bg-[#2A3942] select-none ${className}`}
      aria-label="No profile photo"
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <circle cx="50" cy="50" r="50" fill="currentColor" className="text-[#CFD6D8] dark:text-[#374248]" />
        {/* Head */}
        <circle cx="50" cy="38" r="19" fill="#FFFFFF" />
        {/* Torso / Shoulders */}
        <path
          d="M17 92C17 73.222 31.778 58 50 58C68.222 58 83 73.222 83 92C83 95.314 80.314 98 77 98H23C19.686 98 17 95.314 17 92Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}

/**
 * Unified User Avatar component that displays the user's actual profile photo,
 * and gracefully falls back to the WhatsApp-styled grey silhouette avatar if not present.
 */
export function UserAvatar({ src, name, size = 'md', className = '' }: UserAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const containerSize = sizeClasses[size] || sizeClasses.md;

  if (src && !imgError) {
    return (
      <div
        className={`relative inline-block overflow-hidden rounded-full ring-1 ring-zinc-200 dark:ring-zinc-800 flex-shrink-0 ${containerSize} ${className}`}
      >
        <img
          src={src}
          alt={name || 'User Profile Photo'}
          className="h-full w-full object-cover"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div className={`inline-block flex-shrink-0 ${containerSize} ${className}`}>
      <WhatsAppDefaultAvatar className="h-full w-full" />
    </div>
  );
}
