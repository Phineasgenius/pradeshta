'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from './theme-toggle';
import { LanguageSwitcher } from './language-switcher';

const navLinks = [
  { href: '/', label: 'Map' },
  { href: '/feed', label: 'Feed' },
  { href: '/report', label: 'Report' },
  { href: '/my-reports', label: 'My Reports' },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" />
          <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Pradeshta
          </span>
          <span className="hidden lg:inline text-xs text-zinc-400 dark:text-zinc-500">
            · Report · Track · Resolve
          </span>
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
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-1.5 text-sm font-medium text-white transition"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
