'use client';

import Link from 'next/link';
import { NotificationBell } from '@/components/engage/notification-bell';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/context';
import { ThemeToggle } from './theme-toggle';
import { LanguageSwitcher } from './language-switcher';
import { UserAvatar } from '@/components/ui/avatar';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useTranslation();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      setUser(u);
      if (u && !u.is_anonymous) {
        const metaPfp = (u.user_metadata?.avatar_url as string) || (u.user_metadata?.picture as string) || null;
        if (metaPfp) setUserAvatar(metaPfp);
        if (u.user_metadata?.full_name || u.user_metadata?.name) {
          setUserName(u.user_metadata.full_name || u.user_metadata.name);
        }

        supabase
          .from('profiles')
          .select('role, avatar_url, name')
          .eq('id', u.id)
          .maybeSingle()
          .then(({ data: prof }) => {
            if (prof?.role) setUserRole(prof.role);
            if (prof?.avatar_url) setUserAvatar(prof.avatar_url);
            if (prof?.name) setUserName(prof.name);
          });
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u && !u.is_anonymous) {
        const metaPfp = (u.user_metadata?.avatar_url as string) || (u.user_metadata?.picture as string) || null;
        if (metaPfp) setUserAvatar(metaPfp);
        if (u.user_metadata?.full_name || u.user_metadata?.name) {
          setUserName(u.user_metadata.full_name || u.user_metadata.name);
        }

        supabase
          .from('profiles')
          .select('role, avatar_url, name')
          .eq('id', u.id)
          .maybeSingle()
          .then(({ data: prof }) => {
            if (prof?.role) setUserRole(prof.role);
            if (prof?.avatar_url) setUserAvatar(prof.avatar_url);
            if (prof?.name) setUserName(prof.name);
          });
      } else {
        setUserRole(null);
        setUserAvatar(null);
        setUserName(null);
      }
      router.refresh();
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase, router]);

  const signedIn = !!user && !user.is_anonymous;

  const navLinks = [
    { href: '/', label: t('nav.map', 'Map') },
    { href: '/feed', label: t('nav.feed', 'Feed') },
    { href: '/stats', label: t('nav.stats', 'Leaderboard') },
    { href: '/report', label: t('nav.report', 'Report') },
    { href: '/my-reports', label: t('nav.myReports', 'My Reports') },
  ];

  return (
    <header className="sticky top-0 z-[1050] border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl backdrop-saturate-150 tracking-tight">
      <div className="relative mx-auto flex h-[56px] max-w-6xl items-center justify-between px-3 sm:px-6 md:h-16">
        {/* Left: Mobile Language + Desktop Logo */}
        <div className="flex items-center gap-2">
          <div className="md:hidden">
            <LanguageSwitcher />
          </div>
          <Link href="/" className="hidden md:flex items-center py-1" aria-label={t('app.name', 'Pradeshta')}>
            <img src="/logo.png" alt="Pradeshta" className="h-8 w-auto object-contain md:h-9 dark:hidden" />
            <img src="/logo-dark.png" alt="Pradeshta" className="hidden h-8 w-auto object-contain md:h-9 dark:block" />
          </Link>
        </div>

        {/* Center on Mobile: Centered Logo */}
        <div className="md:hidden absolute left-1/2 -translate-x-1/2 flex items-center pointer-events-auto">
          <Link href="/" className="flex items-center py-1" aria-label={t('app.name', 'Pradeshta')}>
            <img src="/logo.png" alt="Pradeshta" className="h-7 w-auto object-contain dark:hidden" />
            <img src="/logo-dark.png" alt="Pradeshta" className="hidden h-7 w-auto object-contain dark:block" />
          </Link>
        </div>

        {/* Center: Desktop navigation links */}
        <nav className="hidden md:flex items-center gap-1.5">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 ${
                  active
                    ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 ring-1 ring-teal-500/20'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/60'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {/* Officer portal link */}
          <Link
            href={signedIn && (userRole === 'officer' || userRole === 'dept_admin' || userRole === 'admin') ? '/officer' : '/officer/login'}
            className={`relative rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
              pathname.startsWith('/officer')
                ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 ring-1 ring-teal-500/20 font-bold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/60'
            }`}
          >
            👮‍♂️ {signedIn && (userRole === 'officer' || userRole === 'dept_admin') ? 'Officer Queue' : 'Officer'}
          </Link>

          {/* Admin portal link */}
          <Link
            href={signedIn && userRole === 'admin' ? '/admin' : '/admin/login'}
            className={`relative rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
              pathname.startsWith('/admin')
                ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 ring-1 ring-amber-500/20 font-bold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/60'
            }`}
          >
            🏛️ Admin
          </Link>
        </nav>

        {/* Right: Controls & Profile / Sign in */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/stats"
            className={`md:hidden inline-flex h-8 w-8 items-center justify-center rounded-full border text-sm transition ${
              pathname === '/stats'
                ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
            aria-label="Stats & Department Leaderboard"
            title="Stats & Department Leaderboard"
          >
            🏆
          </Link>
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>
          <ThemeToggle />
          {user && <NotificationBell />}
          {signedIn ? (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 p-1 sm:px-3 sm:py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-200 shadow-sm"
            >
              <UserAvatar src={userAvatar} name={userName || user?.email} size="sm" className="h-6 w-6 sm:h-7 sm:w-7" />
              <span className="hidden sm:inline text-xs font-semibold">{userName || user?.email?.split('@')[0] || t('nav.profile', 'Profile')}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-1">
              <Link
                href="/officer/login"
                className="hidden sm:inline-flex items-center rounded-full border border-teal-600/30 dark:border-teal-500/30 bg-teal-50/50 dark:bg-teal-950/30 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100/60 dark:hover:bg-teal-900/50 transition"
              >
                Officer
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 px-3 py-1 sm:px-4 sm:py-1.5 text-xs font-semibold text-white dark:text-zinc-950 shadow-sm transition-all duration-200"
              >
                {t('nav.signIn', 'Sign in')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
