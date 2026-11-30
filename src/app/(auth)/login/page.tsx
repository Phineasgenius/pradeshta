'use client';

import { useEffect, useState } from 'react';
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
    <div className="min-h-[75vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <img
              src="/logo.png"
              alt="Pradeshta"
              className="h-16 w-auto object-contain dark:hidden"
            />
            <img
              src="/logo-dark.png"
              alt="Pradeshta"
              className="h-16 w-auto object-contain hidden dark:block"
            />
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('app.tagline', 'Report · Track · Resolve')}
          </p>
        </div>

        {signedInAs && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-sm space-y-2">
            <p>
              Signed in as <span className="font-medium">{signedInAs}</span>
            </p>
            <div className="flex gap-3">
              <a href={next} className="text-cyan-600 font-medium hover:underline">
                Continue
              </a>
              <button onClick={signOut} className="text-zinc-500 hover:text-red-500">
                Sign out
              </button>
            </div>
          </div>
        )}

        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-2 bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-600 rounded-xl px-4 py-3 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition"
        >
          {t('auth.signInGoogle', 'Continue with Google')}
        </button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-zinc-300 dark:border-zinc-700" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-zinc-50 dark:bg-zinc-950 text-zinc-500">{t('auth.or', 'or')}</span>
          </div>
        </div>

        <div className="space-y-3">
          <input
            type="email"
            placeholder={t('auth.emailPlaceholder', 'Email address')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            onClick={signInWithEmail}
            disabled={loading || !email}
            className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-xl px-4 py-3 font-medium transition"
          >
            {loading ? t('auth.sending', 'Sending...') : t('auth.signInEmail', 'Sign in with email')}
          </button>
        </div>

        {message && <p className="text-sm text-center text-green-600">{message}</p>}
        {error && <p className="text-sm text-center text-red-600">{error}</p>}

        <button
          onClick={signInAsGuest}
          className="w-full text-sm text-zinc-500 hover:text-cyan-600 transition"
        >
          {t('auth.guestReport', 'Report as Guest →')}
        </button>
      </div>
    </div>
  );
}
