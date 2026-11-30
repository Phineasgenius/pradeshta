'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const supabase = createClient();

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  const signInWithEmail = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    setMessage(error ? error.message : 'Check your email for the magic link!');
  };

  const signInAsGuest = async () => {
    await supabase.auth.signInAnonymously();
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-cyan-600">Pradeshta</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Report · Track · Resolve
          </p>
        </div>

        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-3 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
        >
          {/* TODO: Google icon */}
          Continue with Google
        </button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300 dark:border-gray-700" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white dark:bg-gray-950 text-gray-500">or</span>
          </div>
        </div>

        <div className="space-y-3">
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            onClick={signInWithEmail}
            disabled={loading || !email}
            className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-xl px-4 py-3 font-medium transition"
          >
            {loading ? 'Sending...' : 'Sign in with email'}
          </button>
        </div>

        {message && (
          <p className="text-sm text-center text-green-600">{message}</p>
        )}

        <button
          onClick={signInAsGuest}
          className="w-full text-sm text-gray-500 hover:text-cyan-600 transition"
        >
          Report as Guest →
        </button>
      </div>
    </div>
  );
}
