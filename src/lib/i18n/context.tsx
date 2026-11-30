'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import en from './en.json';
import kn from './kn.json';
import hi from './hi.json';
import bn from './bn.json';
import pa from './pa.json';

type Dictionary = typeof en;

const dictionaries: Record<string, any> = {
  en,
  kn,
  hi,
  bn,
  pa,
};

interface I18nContextType {
  locale: string;
  setLocale: (lang: string) => void;
  t: (path: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextType>({
  locale: 'en',
  setLocale: () => {},
  t: (path: string, fallback?: string) => fallback || path,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<string>('en');

  useEffect(() => {
    try {
      const stored = localStorage.getItem('pradeshta_lang');
      if (stored && dictionaries[stored]) {
        setLocaleState(stored);
      }
    } catch (_) {}
  }, []);

  const setLocale = useCallback((lang: string) => {
    if (dictionaries[lang]) {
      setLocaleState(lang);
      try {
        localStorage.setItem('pradeshta_lang', lang);
      } catch (_) {}
    }
  }, []);

  const t = useCallback(
    (path: string, fallback?: string): string => {
      const dict = dictionaries[locale] || dictionaries.en;
      const keys = path.split('.');
      let current: any = dict;

      for (const key of keys) {
        if (current && typeof current === 'object' && key in current) {
          current = current[key];
        } else {
          // Fallback to english
          let enCurrent: any = dictionaries.en;
          for (const enKey of keys) {
            if (enCurrent && typeof enCurrent === 'object' && enKey in enCurrent) {
              enCurrent = enCurrent[enKey];
            } else {
              return fallback || path;
            }
          }
          return typeof enCurrent === 'string' ? enCurrent : fallback || path;
        }
      }

      return typeof current === 'string' ? current : fallback || path;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  return useContext(I18nContext);
}
