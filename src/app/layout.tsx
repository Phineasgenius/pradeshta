import type { Metadata, Viewport } from 'next';
import { Navbar } from '@/components/layout/navbar';
import { BottomNav } from '@/components/layout/bottom-nav';
import { ToastProvider } from '@/components/ui/toast';
import { I18nProvider } from '@/lib/i18n/context';
import { OnlineSyncListener } from '@/components/layout/online-sync-listener';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pradeshta',
  description: 'Report · Track · Resolve civic issues in your community',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#06b6d4',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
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
        className="font-sans antialiased bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 min-h-screen"
      >
        <ToastProvider>
          <I18nProvider>
            <OnlineSyncListener />
            <Navbar />
            <main className="mx-auto max-w-6xl pb-20 md:pb-6">{children}</main>
            <BottomNav />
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
