'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from '@/lib/i18n/context';
import { createClient } from '@/lib/supabase/client';
import { UserAvatar } from '@/components/ui/avatar';

const navIconPaths: Record<string, string> = {
  home: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  feed: 'M4 6h16M4 12h16M4 18h10',
  reports: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  profile: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
};

interface NavItemProps {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  avatarUrl?: string | null;
}

function NavItem({ href, label, icon, active, avatarUrl }: NavItemProps) {
  return (
    <Link
      href={href}
      className={`group flex flex-1 flex-col items-center justify-center gap-0.5 py-2 transition-all duration-200 ${
        active
          ? 'text-teal-600 dark:text-teal-400'
          : 'text-zinc-400 dark:text-zinc-500 active:text-zinc-600 dark:active:text-zinc-300'
      }`}
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200 ${
          active
            ? 'bg-teal-50 dark:bg-teal-950/50 scale-105'
            : 'group-active:bg-zinc-100 dark:group-active:bg-zinc-800'
        }`}
      >
        {href === '/profile' ? (
          <UserAvatar src={avatarUrl} size="sm" className="h-[22px] w-[22px]" />
        ) : (
          <svg className="h-[22px] w-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={active ? 2 : 1.6}>
            <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
          </svg>
        )}
      </span>
      <span className={`text-[10px] leading-tight ${active ? 'font-semibold' : 'font-medium'}`}>
        {label}
      </span>
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const [userAvatar, setUserAvatar] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (u && !u.is_anonymous) {
        const metaPfp = (u.user_metadata?.avatar_url as string) || (u.user_metadata?.picture as string) || null;
        if (metaPfp) setUserAvatar(metaPfp);

        supabase
          .from('profiles')
          .select('avatar_url')
          .eq('id', u.id)
          .maybeSingle()
          .then(({ data: prof }) => {
            if (prof?.avatar_url) setUserAvatar(prof.avatar_url);
          });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      if (u && !u.is_anonymous) {
        const metaPfp = (u.user_metadata?.avatar_url as string) || (u.user_metadata?.picture as string) || null;
        if (metaPfp) setUserAvatar(metaPfp);
      } else {
        setUserAvatar(null);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const items = [
    { href: '/', label: t('nav.home', 'Home'), icon: navIconPaths.home },
    { href: '/feed', label: t('nav.feed', 'Feed'), icon: navIconPaths.feed },
    { href: '/my-reports', label: t('nav.myReports', 'Reports'), icon: navIconPaths.reports },
    { href: '/profile', label: t('nav.profile', 'Profile'), icon: navIconPaths.profile },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[1050] md:hidden">
      {/* Floating Report FAB */}
      <div className="absolute left-1/2 -translate-x-1/2 -top-7 z-10">
        <Link
          href="/report"
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 dark:bg-teal-500 text-white dark:text-zinc-950 shadow-lg shadow-teal-600/30 dark:shadow-teal-500/20 ring-4 ring-white dark:ring-zinc-950 active:scale-95 transition-all duration-200"
          aria-label={t('report.title', 'Report an Issue')}
        >
          <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
        </Link>
        <span className="block text-center text-[10px] font-semibold text-teal-600 dark:text-teal-400 mt-0.5">
          {t('nav.report', 'Report')}
        </span>
      </div>

      {/* Bar */}
      <div className="border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-xl backdrop-saturate-150 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex h-[60px] max-w-md items-stretch">
          {/* Left group */}
          {items.slice(0, 2).map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname === item.href}
            />
          ))}

          {/* Center spacer for FAB */}
          <div className="flex-1" />

          {/* Right group */}
          {items.slice(2).map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname === item.href}
              avatarUrl={item.href === '/profile' ? userAvatar : undefined}
            />
          ))}
        </div>
      </div>
    </nav>
  );
}
