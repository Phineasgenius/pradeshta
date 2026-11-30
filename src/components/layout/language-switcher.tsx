'use client';

import { useState, useRef, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n/context';

const languages = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'ಕ' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' },
  { code: 'bn', label: 'বাংলা', short: 'বা' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', short: 'ਪੰ' },
];

export function LanguageSwitcher() {
  const { locale, setLocale } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    if (open) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const current = languages.find((l) => l.code === locale);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="inline-flex h-8 sm:h-9 items-center gap-1.5 sm:gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 sm:px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 active:scale-[0.97] transition-all duration-200 select-none shadow-sm"
        aria-label="Change language"
        aria-expanded={open}
      >
        <span className="text-sm">🌐</span>
        <span className="font-bold text-[11px] sm:text-xs">{current?.short || 'EN'}</span>
        <svg
          className={`h-3 w-3 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <>
          {/* Backdrop below dropdown, above navbar */}
          <div
            className="fixed inset-0 z-[1090] bg-black/20 dark:bg-black/50 backdrop-blur-xs"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          {/* Unified dropdown anchored cleanly on both mobile (left) and desktop (right) */}
          <div className="absolute left-0 md:left-auto md:right-0 top-full mt-2 w-48 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl shadow-zinc-950/20 dark:shadow-zinc-950/50 p-1.5 z-[1100] animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800 mb-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Select Language</p>
            </div>
            {languages.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setLocale(lang.code);
                  setOpen(false);
                }}
                className={`flex items-center justify-between w-full px-3 py-2 rounded-xl text-left text-xs transition-all duration-150 ${
                  locale === lang.code
                    ? 'text-teal-700 dark:text-teal-400 font-bold bg-teal-50 dark:bg-teal-950/40'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 active:bg-zinc-100 font-medium'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-6 items-center justify-center rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold text-zinc-600 dark:text-zinc-400">
                    {lang.short}
                  </span>
                  <span>{lang.label}</span>
                </div>
                {locale === lang.code && (
                  <svg className="h-4 w-4 text-teal-600 dark:text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
