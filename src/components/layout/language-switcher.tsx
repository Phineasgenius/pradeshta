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
        onClick={() => setOpen(!open)}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 active:scale-[0.97] transition-all duration-200 select-none shadow-sm"
        aria-label="Change language"
        aria-expanded={open}
      >
        <svg className="h-4 w-4 text-zinc-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.5 3.5-5.5 3.5-9S14.5 5.5 12 3m0 18c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3M3.5 9h17M3.5 15h17" />
        </svg>
        <span className="hidden min-[360px]:inline">{current?.label || 'English'}</span>
        <span className="min-[360px]:hidden">{current?.short || 'EN'}</span>
        <svg className={`h-3 w-3 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/20 dark:bg-black/50 backdrop-blur-xs"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />

          {/* Desktop dropdown */}
          <div className="hidden md:block absolute left-0 top-full mt-2 w-48 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl shadow-zinc-950/5 dark:shadow-zinc-950/30 p-1.5 z-50 animate-in fade-in zoom-in-95">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => {
                  setLocale(lang.code);
                  setOpen(false);
                }}
                className={`flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl text-left text-xs transition-all duration-150 ${
                  locale === lang.code
                    ? 'text-teal-700 dark:text-teal-400 font-bold bg-teal-50 dark:bg-teal-950/40'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 font-medium'
                }`}
              >
                <span>{lang.label}</span>
                {locale === lang.code && (
                  <svg className="h-4 w-4 text-teal-600 dark:text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            ))}
          </div>

          {/* Mobile bottom sheet */}
          <div className="md:hidden fixed inset-x-0 bottom-0 z-50 pb-[env(safe-area-inset-bottom)] animate-in slide-in-from-bottom duration-200">
            <div className="mx-3 mb-3 overflow-hidden rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl shadow-zinc-950/10 dark:shadow-zinc-950/40">
              <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 text-center relative">
                <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Select Application Language</p>
              </div>
              <div className="p-2 space-y-1">
                {languages.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setLocale(lang.code);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between w-full px-4 py-3 rounded-2xl text-left text-sm transition-all duration-150 ${
                      locale === lang.code
                        ? 'text-teal-700 dark:text-teal-400 font-bold bg-teal-50 dark:bg-teal-950/40'
                        : 'text-zinc-700 dark:text-zinc-300 active:bg-zinc-100 dark:active:bg-zinc-800 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                        {lang.short}
                      </span>
                      <span className="text-sm font-semibold">{lang.label}</span>
                    </div>
                    {locale === lang.code && (
                      <svg className="h-5 w-5 text-teal-600 dark:text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
