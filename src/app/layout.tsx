import type { Metadata, Viewport } from 'next';
import { Navbar } from '@/components/layout/navbar';
import { BottomNav } from '@/components/layout/bottom-nav';
import { ToastProvider } from '@/components/ui/toast';
import { I18nProvider } from '@/lib/i18n/context';
import { OnlineSyncListener } from '@/components/layout/online-sync-listener';
import {
  Inter,
  Noto_Sans_Kannada,
  Noto_Sans_Devanagari,
  Noto_Sans_Bengali,
  Noto_Sans_Gurmukhi,
} from 'next/font/google';
import './globals.css';

const latin = Inter({ subsets: ['latin'], variable: '--font-latin', display: 'swap' });
const kn = Noto_Sans_Kannada({ subsets: ['kannada'], variable: '--font-kn', display: 'swap', preload: false });
const hi = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-hi', display: 'swap', preload: false });
const bn = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bn', display: 'swap', preload: false });
const pa = Noto_Sans_Gurmukhi({ subsets: ['gurmukhi'], variable: '--font-pa', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: 'Pradeshta - Civic Governance Platform',
  description: 'Report · Track · Resolve civic issues in your community',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${latin.variable} ${kn.variable} ${hi.variable} ${bn.variable} ${pa.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body
        className="font-sans antialiased bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 min-h-screen flex flex-col"
      >
        <ToastProvider>
          <I18nProvider>
            <div className="flex flex-col min-h-screen flex-1">
              <OnlineSyncListener />
              <Navbar />
              <main className="flex-1 flex flex-col w-full mx-auto max-w-6xl pb-24 md:pb-6">{children}</main>
              <BottomNav />
            </div>
          </I18nProvider>
        </ToastProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js'); }`,
          }}
        />
      </body>
    </html>
  );
}
