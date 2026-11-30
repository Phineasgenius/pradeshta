'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/context';

function safeNext(raw: string | null): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

export default function LoginPage() {
  const { t } = useTranslation();
  const [supabase] = useState(() => createClient());
  const [email, setEmail] = useState('');
  const [next, setNext] = useState('/');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [signedInAs, setSignedInAs] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNext(safeNext(params.get('next')));
    if (params.get('error')) setError('Sign-in failed. Please try again.');

    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (u && !u.is_anonymous) setSignedInAs(u.email ?? 'your account');
    });
  }, [supabase]);

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const signInWithGoogle = async () => {
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (error) setError(error.message);
  };

  const signInWithEmail = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callbackUrl() },
    });
    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setMessage(t('auth.checkEmail', 'Check your email for the sign-in link. Open it in this same browser.'));
    }
  };

  const signInAsGuest = async () => {
    setError('');
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      setError('Guest sign-in is not enabled yet. Please use email or Google.');
      return;
    }
    window.location.href = next;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSignedInAs(null);
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center w-full px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <img
              src="/logo.png"
              alt="Pradeshta"
              className="h-14 w-auto object-contain dark:hidden"
            />
            <img
              src="/logo-dark.png"
              alt="Pradeshta"
              className="h-14 w-auto object-contain hidden dark:block"
            />
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
            {t('app.tagline', 'Report · Track · Resolve Civic Issues')}
          </p>
        </div>

        {signedInAs && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-xs space-y-2 shadow-sm">
            <p>
              Signed in as <strong className="text-zinc-900 dark:text-zinc-50">{signedInAs}</strong>
            </p>
            <div className="flex gap-4 pt-1">
              <a href={next} className="text-teal-600 dark:text-teal-400 font-semibold hover:underline">
                Continue to App →
              </a>
              <button onClick={signOut} className="text-zinc-500 hover:text-red-500">
                Sign out
              </button>
            </div>
          </div>
        )}

        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full px-4 py-2.5 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800/80 active:scale-[0.98] transition-all duration-200 shadow-sm"
        >
          {t('auth.signInGoogle', 'Continue with Google')}
        </button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-2.5 bg-zinc-50 dark:bg-zinc-950 text-zinc-400 font-medium">{t('auth.or', 'or')}</span>
          </div>
        </div>

        <div className="space-y-2.5">
          <input
            type="email"
            placeholder={t('auth.emailPlaceholder', 'Enter citizen email address')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            onClick={signInWithEmail}
            disabled={loading || !email}
            className="w-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 disabled:opacity-50 text-white dark:text-zinc-950 rounded-full px-4 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200"
          >
            {loading ? t('auth.sending', 'Sending…') : t('auth.signInEmail', 'Sign in with email')}
          </button>
        </div>

        {message && <p className="text-xs text-center text-emerald-600 dark:text-emerald-400 font-medium">{message}</p>}
        {error && <p className="text-xs text-center text-red-600 dark:text-red-400 font-medium">{error}</p>}

        <div className="space-y-3 pt-2 text-center">
          <button
            onClick={signInAsGuest}
            className="text-xs text-zinc-500 hover:text-teal-600 font-medium transition"
          >
            {t('auth.guestReport', 'Continue as Anonymous Guest →')}
          </button>

          {/* Official Portals Entrances */}
          <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
            <p className="text-[11px] text-zinc-400 font-medium">Government & Staff Access</p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Link
                href="/officer/login"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-teal-600/30 dark:border-teal-500/30 bg-teal-50/50 dark:bg-teal-950/30 px-3.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100/60 dark:hover:bg-teal-900/50 transition shadow-sm"
              >
                <span>👮‍♂️ Officer Portal</span>
                <span>→</span>
              </Link>
              <Link
                href="/admin/login"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-600/30 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/30 px-3.5 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-900/50 transition shadow-sm"
              >
                <span>🏛️ Municipal Admin</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
