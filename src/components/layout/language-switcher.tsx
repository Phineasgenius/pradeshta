'use client';

import { useState } from 'react';

const languages = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
];

export function LanguageSwitcher() {
  const [current, setCurrent] = useState('en');
  const [open, setOpen] = useState(false);

  // TODO: Wire to i18n context and persist preference

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="rounded-lg px-2 py-1 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        {languages.find((l) => l.code === current)?.label || 'EN'}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-32 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-lg py-1 z-50">
          {languages.map((lang) => (
            <button
              key={lang.code}
              onClick={() => { setCurrent(lang.code); setOpen(false); }}
              className={`block w-full px-3 py-1.5 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800 ${
                current === lang.code ? 'text-cyan-600 font-medium' : ''
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
