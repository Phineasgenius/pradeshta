'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/context';
import { ThemeToggle } from './theme-toggle';
import { LanguageSwitcher } from './language-switcher';

export function Navbar() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      router.refresh();
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase, router]);

  const signedIn = !!user && !user.is_anonymous;

  const navLinks = [
    { href: '/', label: t('nav.map', 'Map') },
    { href: '/feed', label: t('nav.feed', 'Feed') },
    { href: '/report', label: t('nav.report', 'Report') },
    { href: '/my-reports', label: t('nav.myReports', 'My Reports') },
  ];

  return (
    <header className="sticky top-0 z-[1050] border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 group py-1"
          aria-label={t('app.name', 'Pradeshta')}
        >
          <img
            src="/logo.png"
            alt="Pradeshta"
            className="h-10 md:h-12 w-auto object-contain dark:hidden transition group-hover:opacity-90"
          />
          <img
            src="/logo-dark.png"
            alt="Pradeshta"
            className="h-10 md:h-12 w-auto object-contain hidden dark:block transition group-hover:opacity-90"
          />
          <span className="sr-only">{t('app.name', 'Pradeshta')}</span>
        </Link>

        {/* Desktop links */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          {signedIn ? (
            <Link
              href="/profile"
              className="hidden sm:inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-sm font-medium hover:border-cyan-500/50 transition"
            >
              {t('nav.profile', 'Profile')}
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-1.5 text-sm font-medium text-white transition"
            >
              {t('nav.signIn', 'Sign in')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
