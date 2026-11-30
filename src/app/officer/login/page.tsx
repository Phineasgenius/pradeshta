'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Department } from '@/types';

export default function OfficerLoginPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [regType, setRegType] = useState<'passcode' | 'request'>('passcode');

  // Form states
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [designation, setDesignation] = useState('');
  const [badgeId, setBadgeId] = useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [signedInUser, setSignedInUser] = useState<any>(null);

  useEffect(() => {
    // Load departments
    supabase
      .from('departments')
      .select('id, name')
      .then(({ data }) => {
        if (data) {
          setDepartments(data as Array<{ id: string; name: string }>);
          if (data.length > 0) setSelectedDeptId(data[0].id);
        }
      });

    // Check existing auth
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user && !data.user.is_anonymous) {
        setSignedInUser(data.user);
        setEmail(data.user.email || '');
      }
    });
  }, [supabase]);

  // Sign in existing officer with email OTP
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/officer`,
        },
      });

      if (error) {
        setError(error.message);
      } else {
        setMessage('Official sign-in link dispatched to your inbox. Click the link to access your portal.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to send sign-in link.');
    } finally {
      setLoading(false);
    }
  };

  // Submit officer verification / registration
  const handleOfficerVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await fetch('/api/officer/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name,
          department_id: selectedDeptId,
          type: regType,
          passcode: regType === 'passcode' ? passcode : undefined,
          designation: regType === 'request' ? designation : undefined,
          badge_id: regType === 'request' ? badgeId : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verification failed. Check your passcode or try again.');
      } else {
        if (data.status === 'approved') {
          setMessage('✅ Officer verification confirmed! Redirecting to Officer Dashboard…');
          setTimeout(() => {
            router.push('/officer');
            router.refresh();
          }, 1200);
        } else {
          setMessage('⏳ Officer request submitted! Your Municipal Administrator will review and approve your account. Notification dispatched to pradeshta.demo@gmail.com.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Something went wrong during verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center w-full px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Government Portal Badge */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-600/30 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-950/40 px-3.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <span>🏛️</span>
            <span>Government of India · Municipal Operations</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Officer & Department Portal
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Restricted access for authorized municipal staff, field engineers & inspectors
          </p>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-1 text-xs font-semibold">
          <button
            onClick={() => {
              setMode('signin');
              setError('');
              setMessage('');
            }}
            className={`rounded-lg py-2 transition-all duration-200 ${
              mode === 'signin'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Sign In with Email
          </button>
          <button
            onClick={() => {
              setMode('register');
              setError('');
              setMessage('');
            }}
            className={`rounded-lg py-2 transition-all duration-200 ${
              mode === 'register'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Verify Officer Access
          </button>
        </div>

        {/* Existing Session Banner */}
        {signedInUser && (
          <div className="rounded-xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/50 dark:bg-teal-950/30 p-3 text-xs flex items-center justify-between">
            <span className="truncate">
              Logged in as <strong className="text-zinc-900 dark:text-zinc-100">{signedInUser.email}</strong>
            </span>
            <Link
              href="/officer"
              className="text-teal-700 dark:text-teal-400 font-semibold hover:underline flex-shrink-0"
            >
              Go to Tickets →
            </Link>
          </div>
        )}

        {/* Sign In Form */}
        {mode === 'signin' && (
          <form
            onSubmit={handleEmailSignIn}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-sm"
          >
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Official Department Email
              </label>
              <input
                type="email"
                required
                placeholder="officer.name@bbmp.gov.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-[11px] text-zinc-400">
                A secure login link will be sent to this address
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !email}
              className="w-full rounded-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 disabled:opacity-50 text-white dark:text-zinc-950 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200"
            >
              {loading ? 'Dispatched…' : 'Send Official Magic Link'}
            </button>
          </form>
        )}

        {/* Verification / Registration Form */}
        {mode === 'register' && (
          <form
            onSubmit={handleOfficerVerification}
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4 shadow-sm"
          >
            {/* Verification Method Sub-Toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Verification Method
              </label>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setRegType('passcode')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    regType === 'passcode'
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 ring-2 ring-teal-500/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="font-bold">🔑 Instant Passcode</p>
                  <p className="text-[10px] font-normal text-zinc-400 mt-0.5">Govt security token</p>
                </button>

                <button
                  type="button"
                  onClick={() => setRegType('request')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    regType === 'request'
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 ring-2 ring-teal-500/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/60 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <p className="font-bold">📋 Admin Approval</p>
                  <p className="text-[10px] font-normal text-zinc-400 mt-0.5">Badge ID verification</p>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Er. Rajesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="rajesh@pwd.gov.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Department selection */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                Department
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 font-medium"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Passcode field for Instant Mode */}
            {regType === 'passcode' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Department Security Passcode
                  </label>
                  <span className="text-[10px] text-teal-600 dark:text-teal-400 font-medium">
                    Demo: GOVT-OFFICER-2025
                  </span>
                </div>
                <input
                  type="password"
                  required
                  placeholder="Enter authorized department token"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                />
                <p className="text-[10px] text-zinc-400">
                  Provided by your department administrator or municipal IT head
                </p>
              </div>
            )}

            {/* Fields for Request Mode */}
            {regType === 'request' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Official Designation
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Assistant Executive Engineer"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Govt Badge / Employee ID
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="BBMP-PWD-4092"
                    value={badgeId}
                    onChange={(e) => setBadgeId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email || !name}
              className="w-full rounded-full bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 disabled:opacity-50 text-white dark:text-zinc-950 py-2.5 text-xs font-semibold shadow-sm transition-all duration-200"
            >
              {loading
                ? 'Validating Credentials…'
                : regType === 'passcode'
                  ? 'Verify & Activate Officer Access'
                  : 'Submit for Admin Review'}
            </button>
          </form>
        )}

        {/* Messages */}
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

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link href="/login" className="text-xs text-zinc-500 hover:text-teal-600">
            ← Switch to Citizen Sign-In
          </Link>
        </div>
      </div>
    </div>
  );
}
