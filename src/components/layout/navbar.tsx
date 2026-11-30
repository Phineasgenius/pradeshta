'use client';

import Link from 'next/link';
import { ThemeToggle } from './theme-toggle';

export function Navbar() {
  // TODO: Add auth state, language switcher, mobile menu
  return (
    <nav className="hidden md:flex items-center justify-between border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 px-6 py-3">
      <Link href="/" className="text-xl font-bold text-cyan-600">
        Pradeshta
      </Link>
      <div className="flex items-center gap-6 text-sm">
        <Link href="/feed" className="hover:text-cyan-600 transition">Feed</Link>
        <Link href="/report" className="hover:text-cyan-600 transition">Report</Link>
        <Link href="/my-reports" className="hover:text-cyan-600 transition">My Reports</Link>
        <ThemeToggle />
        {/* TODO: Language switcher */}
        <Link href="/login" className="bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg px-3 py-1.5 text-sm transition">
          Login
        </Link>
      </div>
    </nav>
  );
}
