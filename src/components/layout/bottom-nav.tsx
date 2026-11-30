'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const tabs = [
  { href: '/', label: 'Home', icon: '🏠' },
  { href: '/feed', label: 'Feed', icon: '📋' },
  { href: '/report', label: 'Report', icon: '📷', accent: true },
  { href: '/my-reports', label: 'Reports', icon: '📝' },
  { href: '/profile', label: 'Profile', icon: '👤' },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
      <div className="flex items-center justify-around py-2">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-xs transition ${
                tab.accent
                  ? 'text-white'
                  : active
                    ? 'text-cyan-600'
                    : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {tab.accent ? (
                <span className="flex h-12 w-12 -mt-6 items-center justify-center rounded-full bg-cyan-600 text-white text-xl shadow-lg">
                  {tab.icon}
                </span>
              ) : (
                <span className="text-lg">{tab.icon}</span>
              )}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
