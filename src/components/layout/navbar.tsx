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
  const router = useRouter();
  const { t } = useTranslation();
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

  const signedIn = !!user && !user.is_anonymous; // guests still see "Sign in"

  const navLinks = [
    { href: '/', label: t('nav.map', 'Map') },
    { href: '/feed', label: t('nav.feed', 'Feed') },
    { href: '/report', label: t('nav.report', 'Report') },
    { href: '/my-reports', label: t('nav.myReports', 'My Reports') },
  ];

  return (
    <header className="sticky top-0 z-[1050] border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md">
      {/* Phone: language | centred logo | theme. Desktop: logo | links | controls. */}
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 md:flex md:h-16 md:justify-between">
        <div className="flex items-center justify-start md:hidden">
          <LanguageSwitcher />
        </div>

        <Link href="/" className="flex items-center justify-self-center py-1" aria-label={t('app.name', 'Pradeshta')}>
          <img src="/logo.png" alt="Pradeshta" className="h-8 w-auto object-contain md:h-10 dark:hidden" />
          <img src="/logo-dark.png" alt="Pradeshta" className="hidden h-8 w-auto object-contain md:h-10 dark:block" />
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'text-zinc-900 dark:text-zinc-50 bg-zinc-100 dark:bg-zinc-800'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-2">
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>
          <ThemeToggle />
          {signedIn ? (
            <Link
              href="/profile"
              className="hidden md:inline-flex items-center rounded-lg border border-zinc-300 dark:border-zinc-700 px-3.5 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              {t('nav.profile', 'Profile')}
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden md:inline-flex items-center rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3.5 py-1.5 text-sm font-medium text-white dark:text-zinc-900 hover:opacity-90 transition"
            >
              {t('nav.signIn', 'Sign in')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
