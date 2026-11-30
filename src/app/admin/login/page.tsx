'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function AdminLoginPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [mode, setMode] = useState<'passcode' | 'email'>('passcode');
  const [adminCode, setAdminCode] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Handle Admin Code verification
  const handleAdminCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminCode) return;
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: adminCode, email, name }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Access denied. Please check your administrative security code.');
      } else {
        setMessage('✅ Administrative authorization granted. Redirecting to Admin Operations…');
        setTimeout(() => {
          router.push('/admin');
          router.refresh();
        }, 1000);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error verifying admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Admin Email Magic Link
  const handleAdminEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      });

      if (error) {
        setError(error.message);
      } else {
        setMessage('Admin sign-in link dispatched. Click the email link to access the administrative portal.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to dispatch sign-in link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center w-full px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-600/30 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <span>🏛️</span>
            <span>Municipal Commissioner & Head Office Operations</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Municipal Admin Portal
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Platform governance, officer approvals, SLA policies & multi-agency triage
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-1 text-xs font-semibold">
          <button
            onClick={() => {
              setMode('passcode');
              setError('');
              setMessage('');
            }}
            className={`rounded-lg py-2 transition-all duration-200 ${
              mode === 'passcode'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Admin Access Code
          </button>
          <button
            onClick={() => {
              setMode('email');
              setError('');
              setMessage('');
            }}
            className={`rounded-lg py-2 transition-all duration-200 ${
              mode === 'email'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Admin Email Link
          </button>
        </div>

        {/* Passcode Form */}
        {mode === 'passcode' && (
          <form
            onSubmit={handleAdminCodeSubmit}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-sm"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Administrative Security Code
                </label>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                  Default: PRADESHTA-ADMIN-2025
                </span>
              </div>
              <input
                type="password"
                required
                placeholder="Enter master admin authorization code"
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tracking-wider"
              />
              <p className="text-[10px] text-zinc-400">
                Defined in your system environment (ADMIN_ACCESS_CODE)
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                Administrator Name (Optional)
              </label>
              <input
                type="text"
                placeholder="Commissioner Office"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !adminCode}
              className="w-full rounded-full bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 disabled:opacity-50 text-white dark:text-zinc-950 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200"
            >
              {loading ? 'Authenticating Admin Access…' : 'Enter Admin Operations Portal'}
            </button>
          </form>
        )}

        {/* Email Magic Link Form */}
        {mode === 'email' && (
          <form
            onSubmit={handleAdminEmailSubmit}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-sm"
          >
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Municipal Admin Email
              </label>
              <input
                type="email"
                required
                placeholder="commissioner@bbmp.gov.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-[11px] text-zinc-400">
                An official sign-in link will be dispatched to this email address
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full rounded-full bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400 disabled:opacity-50 text-white dark:text-zinc-950 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200"
            >
              {loading ? 'Sending Link…' : 'Send Admin Magic Link'}
            </button>
          </form>
        )}

        {/* Status Messages */}
        {message && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed font-medium">
            {message}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300 leading-relaxed font-medium">
            {error}
          </div>
        )}

        {/* Portal Switcher Navigation */}
        <div className="pt-2 flex flex-col items-center gap-2 text-xs">
          <Link
            href="/officer/login"
            className="text-zinc-500 hover:text-teal-600 font-medium transition"
          >
            👮‍♂️ Switch to Field Officer / Department Login →
          </Link>
          <Link
            href="/login"
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition"
          >
            ← Citizen Portal Login
          </Link>
        </div>
      </div>
    </div>
  );
}
